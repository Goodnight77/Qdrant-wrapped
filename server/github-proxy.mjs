const cache = new Map();
const publicRepos = new Set();
const json = (status, message, extra = {}) => ({
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra },
  body: JSON.stringify({ message }),
});
export function allowedGitHub(url, knownRepos = publicRepos) {
  const path = url.pathname;
  if (/^\/users\/[a-z\d-]{1,39}(\/(starred|social_accounts))?$/i.test(path))
    return [...url.searchParams.keys()].every((k) =>
      ['page', 'per_page', 'sort', 'direction'].includes(k),
    );
  if (path === '/search/issues') {
    const q = url.searchParams.get('q') || '';
    return (
      /^author:[a-z\d-]{1,39} org:qdrant org:qdrant-labs is:public is:(pr|issue)( is:merged)?( (created|merged):20\d{2}-01-01\.\.20\d{2}-12-31)?$/i.test(
        q,
      ) &&
      [...url.searchParams.keys()].every((k) =>
        ['q', 'page', 'per_page', 'sort', 'order'].includes(k),
      )
    );
  }
  const match = path.match(/^\/repos\/(qdrant(?:-labs)?\/[^/]+)\/pulls\/\d+\/reviews$/);
  return (
    !!match &&
    (knownRepos === null || knownRepos.has(match[1])) &&
    [...url.searchParams.keys()].every((k) => ['page', 'per_page'].includes(k))
  );
}
async function github(path, accept, token, fetcher) {
  return fetcher('https://api.github.com' + path, {
    headers: {
      Accept: accept,
      'User-Agent': 'qdrant-wrapped',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(30000),
  });
}
// Serverless instances do not share memory, so a review lookup for a repository this
// instance has not seen in a search is allowed only after GitHub confirms it is public.
async function isPublicRepo(repo, token, fetcher) {
  if (publicRepos.has(repo)) return true;
  const response = await github('/repos/' + repo, 'application/vnd.github+json', token, fetcher);
  if (!response.ok) return false;
  const body = await response.json();
  if (
    body.private !== false ||
    !['qdrant', 'qdrant-labs'].includes(body.owner?.login?.toLowerCase())
  )
    return false;
  publicRepos.add(repo);
  return true;
}
/** Returns { status, headers, body } for an /api/github/... request URL. */
export async function proxyRequest(url, { token = '', fetcher = fetch } = {}) {
  const target = new URL(
    url.pathname.slice('/api/github'.length) + url.search,
    'https://api.github.com',
  );
  if (!allowedGitHub(target, null)) return json(400, 'Unsupported public GitHub request');
  const key = target.pathname + target.search;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.time < 300000) return cached;
  try {
    const repo = target.pathname.match(/^\/repos\/(qdrant(?:-labs)?\/[^/]+)\//)?.[1];
    if (repo && !(await isPublicRepo(repo, token, fetcher)))
      return json(400, 'Unsupported public GitHub request');
    const accept = target.pathname.endsWith('/starred')
      ? 'application/vnd.github.star+json'
      : 'application/vnd.github+json';
    const response = await github(key, accept, token, fetcher);
    const body = await response.text();
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
    for (const name of ['x-ratelimit-remaining', 'x-ratelimit-reset', 'retry-after', 'link']) {
      const value = response.headers.get(name);
      if (value) headers[name] = value;
    }
    const result = { status: response.status, headers, body, time: Date.now() };
    if (response.status !== 200) return result;
    const searchBody = target.pathname === '/search/issues' ? JSON.parse(body) : null;
    for (const item of searchBody?.items || []) {
      const found = new URL(item.repository_url).pathname.replace('/repos/', '');
      if (/^qdrant(-labs)?\//.test(found)) publicRepos.add(found);
    }
    if (searchBody?.incomplete_results) return result;
    // Complete public responses are identical for every visitor; let the CDN share them.
    headers['Cache-Control'] = 'public, max-age=60, s-maxage=300, stale-while-revalidate=600';
    if (cache.size >= 250) cache.delete(cache.keys().next().value);
    cache.set(key, result);
    return result;
  } catch {
    return json(503, 'GitHub is temporarily unavailable. Please try again.');
  }
}
const hits = new Map();
/** Per-IP fixed window, kept per instance; use a Vercel Firewall rule if abused. */
export function rateLimited(ip, limit = 900, windowMs = 600000, now = Date.now()) {
  const entry = hits.get(ip);
  if (!entry || now - entry.start > windowMs) {
    if (hits.size > 5000) hits.clear();
    hits.set(ip, { start: now, count: 1 });
    return false;
  }
  return ++entry.count > limit;
}
/** Rejects requests that browsers mark as coming from another site. */
export function crossSite(headers, host) {
  if (headers['sec-fetch-site'] === 'cross-site') return true;
  const origin = headers.origin;
  if (!origin) return false;
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}
const avatarPattern = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;
/** Fetches a GitHub avatar for same-origin canvas use. */
export async function avatarRequest(login, fetcher = fetch) {
  if (!avatarPattern.test(login || '')) return { status: 400, headers: {}, body: 'Invalid user' };
  try {
    const response = await fetcher(`https://github.com/${encodeURIComponent(login)}.png?size=256`, {
      signal: AbortSignal.timeout(15000),
    });
    const type = response.headers.get('content-type') || '';
    if (!response.ok || !type.startsWith('image/')) throw new Error('Avatar unavailable');
    return {
      status: 200,
      headers: {
        'Content-Type': type,
        'Cache-Control': 'public, max-age=3600, s-maxage=86400',
        'X-Content-Type-Options': 'nosniff',
      },
      body: Buffer.from(await response.arrayBuffer()),
    };
  } catch {
    return { status: 502, headers: { 'Cache-Control': 'no-store' }, body: 'Avatar unavailable' };
  }
}
