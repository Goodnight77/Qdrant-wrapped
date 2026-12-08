import { summarize } from './archetypes.js';
export function parseHandle(value) {
  const handle = value.trim().replace(/^@/, '');
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(handle) || handle.includes('--'))
    throw new Error('Enter a valid GitHub username.');
  return handle;
}

export async function apiFetch(url, options) {
  // The server proxy holds the GitHub credential; it never enters the browser.
  if (typeof window !== 'undefined') {
    const parsed = new URL(url);
    const local = await fetch(`/api/github${parsed.pathname}${parsed.search}`, options);
    if (local.status !== 404 || local.headers.get('X-Wrapped-Proxy') === '1') return local;
  }
  return fetch(url, options);
}
async function request(path, signal, fetcher) {
  const response = await fetcher(`https://api.github.com${path}`, {
    headers: { Accept: 'application/vnd.github+json' },
    signal,
  });
  if (!response.ok) {
    if (response.status === 404)
      throw new Error(
        /^\/users\/[^/]+$/.test(path)
          ? 'That GitHub account was not found. Check the username and try again.'
          : 'GitHub could not find this activity. It may have moved or become unavailable.',
      );
    if ([403, 429].includes(response.status)) {
      const reset = response.headers?.get('x-ratelimit-reset');
      throw new Error(
        `GitHub declined the request or reached its API limit.${reset ? ' Try again after ' + new Date(Number(reset) * 1000).toLocaleTimeString() + '.' : ' Please retry later.'}`,
      );
    }
    if (response.status === 503)
      throw new Error(
        'The local GitHub connection is unavailable. Check the server’s network access and GitHub CLI login.',
      );
    throw new Error(
      `GitHub could not complete the request (${response.status}). Please try again.`,
    );
  }
  return response.json();
}

export async function loadStar(handle, { signal, fetcher = apiFetch, onProgress = () => {} } = {}) {
  const starSignal = AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(45000)]);
  try {
    // Four pages per round: long star lists finish in a quarter of the round trips.
    for (let page = 1; ; page += 4) {
      onProgress(`Checking your starred repositories · page ${page}…`);
      const batch = await Promise.all(
        [0, 1, 2, 3].map((i) =>
          request(
            `/users/${encodeURIComponent(handle)}/starred?per_page=100&page=${page + i}`,
            starSignal,
            async (url, options) =>
              fetcher(url, { ...options, headers: { Accept: 'application/vnd.github.star+json' } }),
          ),
        ),
      );
      for (const items of batch) {
        const found = items.find((item) => item.repo.full_name.toLowerCase() === 'qdrant/qdrant');
        if (found) return { status: 'found', date: found.starred_at };
        // GitHub can return short pages mid-list (hidden repos), so only an empty page ends it.
        if (!items.length) return { status: 'not-found' };
      }
    }
  } catch (error) {
    if (signal?.aborted) throw error;
    return {
      status: 'unknown',
      reason: starSignal.aborted
        ? 'The star lookup took too long. Your contribution story is ready; retry this lookup when you like.'
        : error.message,
    };
  }
}

export async function loadStory(
  rawHandle,
  period = 'all',
  { signal, fetcher = apiFetch, onProgress = () => {} } = {},
) {
  const handle = parseHandle(rawHandle);
  if (period !== 'all' && !/^20\d{2}$/.test(period)) throw new Error('Choose a valid timeframe.');
  const get = (path) => request(path, signal, fetcher);
  const search = async (query, size = 100, page = 1, searchSignal = signal) => {
    const path = `/search/issues?${new URLSearchParams({ q: query, sort: 'created', order: 'asc', per_page: String(size), page: String(page) })}`;
    let result = await request(path, searchSignal, fetcher);
    if (result.incomplete_results) result = await request(path, searchSignal, fetcher);
    return result;
  };
  const base = `author:${handle} org:qdrant org:qdrant-labs is:public`;
  const date = (field) => (period === 'all' ? '' : ` ${field}:${period}-01-01..${period}-12-31`);
  onProgress('Finding your public GitHub profile…');
  const user = await get(`/users/${encodeURIComponent(handle)}`);
  if (user.type === 'Organization')
    throw new Error('Enter a personal GitHub username, not an organization.');
  onProgress('Reading your Qdrant pull requests and issues…');
  // Four parallel searches stay well under the 30/minute authenticated search limit.
  const mergedQuery = `${base} is:pr is:merged${date('merged')}`;
  const [prs, issues, merged, allTimePrs] = await Promise.all([
    search(`${base} is:pr${date('created')}`),
    search(`${base} is:issue${date('created')}`),
    search(mergedQuery),
    period === 'all' ? null : search(`${base} is:pr`, 1),
  ]);
  if ([prs, issues, merged].some((r) => r.incomplete_results))
    throw new Error(
      'GitHub returned incomplete search results. Please retry so your card does not show unreliable counts.',
    );
  const firstResult = allTimePrs || prs;
  if (firstResult.incomplete_results)
    throw new Error('GitHub could not confirm your first contribution. Please retry.');
  const first = firstResult.items[0];
  const warnings = [];
  if (prs.total_count > prs.items.length || issues.total_count > issues.items.length)
    warnings.push(
      'Story details use the earliest 100 PRs and 100 issues at most. Headline counts use GitHub’s full search totals.',
    );
  onProgress('Looking for community connections…');
  // The star check runs alongside the review lookup instead of before it.
  const starLookup = loadStar(handle, { signal, fetcher });
  starLookup.catch(() => {}); // awaited later; avoid an unhandled rejection if the story aborts first
  const reviewers = new Map();
  let reviewedPrs = 0;
  const reviewSample = [...merged.items];
  let reviewersComplete = merged.total_count <= 1000;
  let reviewError = reviewersComplete
    ? ''
    : 'Your history exceeds the GitHub Search 1,000-PR limit. We cannot confirm your top reviewer.';
  const reviewController = new AbortController();
  const reviewSignal = AbortSignal.any([
    ...(signal ? [signal] : []),
    reviewController.signal,
    AbortSignal.timeout(120000),
  ]);
  try {
    if (reviewersComplete)
      for (let page = 2; reviewSample.length < merged.total_count; page++) {
        const result = await search(mergedQuery, 100, page, reviewSignal);
        if (result.incomplete_results || !result.items.length)
          throw new Error('GitHub returned an incomplete merged-PR history.');
        reviewSample.push(...result.items);
      }
    let nextPr = 0;
    const worker = async () => {
      while (reviewersComplete && nextPr < reviewSample.length) {
        const pr = reviewSample[nextPr++];
        try {
          const path = new URL(pr.repository_url).pathname;
          const humans = new Set();
          for (let page = 1; ; page++) {
            const reviews = await request(
              `${path}/pulls/${pr.number}/reviews?per_page=100&page=${page}`,
              reviewSignal,
              fetcher,
            );
            for (const review of reviews)
              if (
                review.user &&
                review.user.type !== 'Bot' &&
                review.user.login.toLowerCase() !== handle.toLowerCase()
              )
                humans.add(review.user.login);
            if (reviews.length < 100) break;
          }
          for (const login of humans) reviewers.set(login, (reviewers.get(login) || 0) + 1);
          reviewedPrs++;
          onProgress(`Finding your top reviewer · PR ${reviewedPrs} of ${merged.total_count}…`);
        } catch (error) {
          reviewersComplete = false;
          reviewError = error.message;
          reviewController.abort();
        }
      }
    };
    if (reviewersComplete)
      await Promise.all(Array.from({ length: Math.min(8, reviewSample.length) }, worker));
    if (signal?.aborted) throw signal.reason;
    if (reviewSignal.aborted)
      reviewError =
        'The complete review lookup could not finish. Your contribution story is ready, but we will not guess your top reviewer.';
  } catch (error) {
    if (signal?.aborted) throw error;
    reviewersComplete = false;
    reviewError = error.message;
  }
  const star = await starLookup;
  const sortedReviewers = [...reviewers].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  let topReviewerTwitter = '',
    topReviewerLinkedIn = '';
  if (reviewersComplete && sortedReviewers[0]) {
    const profilePath = `/users/${encodeURIComponent(sortedReviewers[0][0])}`;
    const socialSignal = AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(5000)]);
    const [profile, accounts] = await Promise.allSettled([
      request(profilePath, socialSignal, fetcher),
      request(profilePath + '/social_accounts', socialSignal, fetcher),
    ]);
    if (signal?.aborted) throw signal.reason;
    if (
      profile.status === 'fulfilled' &&
      /^[a-z\d_]{1,15}$/i.test(profile.value.twitter_username || '')
    )
      topReviewerTwitter = profile.value.twitter_username;
    if (accounts.status === 'fulfilled' && Array.isArray(accounts.value))
      topReviewerLinkedIn =
        accounts.value.find((account) => account.provider === 'linkedin')?.url || '';
  }
  return {
    user: { login: user.login, name: user.name },
    period,
    prs: prs.items,
    issues: issues.items,
    prCount: prs.total_count,
    issueCount: issues.total_count,
    mergedCount: merged.total_count,
    mergedRepoCount:
      reviewSample.length === merged.total_count
        ? new Set(reviewSample.map((pr) => pr.repository_url)).size
        : undefined,
    first,
    star,
    reviewers: sortedReviewers,
    topReviewerTwitter,
    topReviewerLinkedIn,
    reviewedPrs,
    reviewersComplete,
    reviewError,
    warnings,
    ...summarize(prs.items, issues.total_count),
  };
}
