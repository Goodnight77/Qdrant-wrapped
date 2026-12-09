import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHandle, loadStory, loadStar } from '../public/js/github.js';
import { summarize, archetypes } from '../public/js/archetypes.js';

test('validates handles and rejects query injection', () => {
  assert.equal(parseHandle(' @Goodnight77 '), 'Goodnight77');
  for (const value of ['', 'a b', 'a org:other', '-a', 'a-', 'a--b', '<script>', 'a'.repeat(40)])
    assert.throws(() => parseHandle(value));
});
test('specific PR themes beat generic fix/feat prefixes without double counting', () => {
  const result = summarize(
    [
      { title: 'fix: docs typo' },
      { title: 'feat: integration connector' },
      { title: 'test: improve coverage' },
    ],
    0,
  );
  assert.equal(
    result.categories.reduce((sum, [, n]) => sum + n, 0),
    3,
  );
  assert.ok(result.categories.some(([name]) => name === 'Knowledge Architect'));
  assert.equal(archetypes.length, 17);
});
test('empty and issue-only profiles get honest fallbacks', () => {
  assert.equal(summarize([], 0).archetype[0], 'Vector Explorer');
  assert.equal(summarize([], 3).archetype[0], 'Community Scout');
});
function fixture({ incomplete = false, total = 1, starStatus = 200 } = {}) {
  const calls = [];
  const pr = {
    title: 'docs: fix guide',
    number: 42,
    html_url: 'https://github.com/qdrant/qdrant/pull/42',
    repository_url: 'https://api.github.com/repos/qdrant/qdrant',
    created_at: '2020-01-01T00:00:00Z',
    pull_request: { merged_at: '2026-01-01T00:00:00Z' },
  };
  const fetcher = async (input, options) => {
    const url = new URL(input);
    calls.push(url);
    if (url.pathname.endsWith('/starred'))
      return { ok: starStatus === 200, status: starStatus, json: async () => [] };
    if (url.pathname.endsWith('/reviews'))
      return {
        ok: true,
        json: async () => [
          { user: { login: 'reviewer', type: 'User' } },
          { user: { login: 'reviewer', type: 'User' } },
          { user: { login: 'Goodnight77', type: 'User' } },
          { user: { login: 'robot', type: 'Bot' } },
        ],
      };
    if (url.pathname === '/users/Goodnight77')
      return { ok: true, json: async () => ({ login: 'Goodnight77' }) };
    if (url.pathname === '/search/issues')
      return {
        ok: true,
        json: async () => ({ total_count: total, incomplete_results: incomplete, items: [pr] }),
      };
    throw new Error(`Unexpected request ${input}`);
  };
  return { calls, fetcher };
}
test('year queries use correct dates and first PR lookup stays all time', async () => {
  const f = fixture();
  const result = await loadStory('Goodnight77', '2026', { fetcher: f.fetcher });
  const queries = f.calls
    .filter((u) => u.pathname === '/search/issues')
    .map((u) => u.searchParams.get('q'));
  assert.match(queries[0], /created:2026-01-01\.\.2026-12-31/);
  assert.match(queries[2], /merged:2026-01-01\.\.2026-12-31/);
  assert.equal(queries[3], 'author:Goodnight77 org:qdrant org:qdrant-labs is:public is:pr');
  assert.deepEqual(result.reviewers, [['reviewer', 1]]);
  assert.equal(result.star.status, 'not-found');
});
test('optional star failures do not invent an unstarred status', async () => {
  const f = fixture({ starStatus: 403 });
  const result = await loadStory('Goodnight77', 'all', { fetcher: f.fetcher });
  assert.equal(result.star.status, 'unknown');
});
test('sample limits are disclosed while preserving full counts', async () => {
  const f = fixture({ total: 130 });
  const result = await loadStory('Goodnight77', 'all', { fetcher: f.fetcher });
  assert.equal(result.prCount, 130);
  assert.equal(result.prs.length, 1);
  assert.equal(result.warnings.length, 1);
});
test('incomplete counts cannot produce a share card', async () => {
  const f = fixture({ incomplete: true });
  await assert.rejects(loadStory('Goodnight77', 'all', { fetcher: f.fetcher }), /incomplete/);
});
test('missing accounts and rate limits give useful errors', async () => {
  for (const [status, message] of [
    [404, /not found/],
    [403, /limit/],
    [429, /limit/],
  ])
    await assert.rejects(
      loadStory('Goodnight77', 'all', { fetcher: async () => ({ ok: false, status }) }),
      message,
    );
});
test('star lookup continues beyond the old 300-star cap', async () => {
  let pages = 0;
  const fetcher = async () => ({
    ok: true,
    json: async () => {
      pages++;
      return pages === 8
        ? [{ repo: { full_name: 'qdrant/qdrant' }, starred_at: '2025-08-03T15:18:09Z' }]
        : Array.from({ length: 100 }, () => ({ repo: { full_name: 'other/repo' } }));
    },
  });
  const star = await loadStar('Goodnight77', { fetcher });
  assert.equal(star.status, 'found');
  assert.equal(pages, 8);
  assert.equal(star.date, '2025-08-03T15:18:09Z');
});
test('top reviewer includes all merged PRs, not just five', async () => {
  const f = fixture();
  let reviewRequests = 0;
  const fetcher = async (input, options) => {
    const url = new URL(input);
    if (url.pathname.endsWith('/reviews')) {
      reviewRequests++;
      return {
        ok: true,
        json: async () => [{ user: { login: 'real-top-reviewer', type: 'User' } }],
      };
    }
    const result = await f.fetcher(input, options);
    if (url.pathname === '/search/issues' && url.searchParams.get('q').includes('is:merged')) {
      const original = await result.json();
      return {
        ok: true,
        json: async () => ({
          ...original,
          total_count: 7,
          items: Array.from({ length: 7 }, (_, i) => ({ ...original.items[0], number: i + 1 })),
        }),
      };
    }
    return result;
  };
  const result = await loadStory('Goodnight77', 'all', { fetcher });
  assert.equal(reviewRequests, 7);
  assert.equal(result.reviewersComplete, true);
  assert.deepEqual(result.reviewers[0], ['real-top-reviewer', 7]);
});
test('organization usernames are rejected before contribution queries', async () => {
  await assert.rejects(
    loadStory('qdrant', 'all', {
      fetcher: async () => ({ ok: true, json: async () => ({ type: 'Organization' }) }),
    }),
    /personal GitHub username/,
  );
});
test('topic beats format, and common docs PRs count half when picking the archetype', () => {
  const titles = (list) => list.map((title) => ({ title }));
  assert.equal(
    summarize(titles(['Hybrid Search tutorial: runnable code']), 0).archetype[0],
    'Relevance Tuner',
  );
  const mixed = summarize(titles(['docs: a', 'docs: b', 'docs: c', 'blog: x', 'article: y']), 0);
  assert.equal(mixed.archetype[0], 'Vector Storyteller');
  assert.deepEqual(mixed.categories[0], ['Knowledge Architect', 3]);
  assert.equal(
    summarize(titles(['Rework tutorial', 'notebook fix']), 0).archetype[0],
    'Pathfinder',
  );
});
test('a short starred page mid-list does not end the star search', async () => {
  const repo = (name) => ({ repo: { full_name: name }, starred_at: '2025-08-03T15:18:09Z' });
  const pages = {
    1: Array.from({ length: 97 }, (_, i) => repo(`other/r${i}`)),
    2: [repo('qdrant/qdrant')],
  };
  const fetcher = async (input) => {
    const page = new URL(input).searchParams.get('page');
    return { ok: true, json: async () => pages[page] || [] };
  };
  const star = await loadStar('Goodnight77', { fetcher });
  assert.equal(star.status, 'found');
});
test('repo, labels and prefixes beat noisy title words', async () => {
  const { classify } = await import('../public/js/archetypes.js');
  const pr = (repo, title, labels = []) => ({
    title,
    labels: labels.map((name) => ({ name })),
    repository_url: `https://api.github.com/repos/${repo}`,
  });
  assert.equal(classify(pr('qdrant/go-client', 'Fix typo')), 'Client Champion');
  assert.equal(
    classify(pr('qdrant/landing_page', 'Add multitenancy article')),
    'Vector Storyteller',
  );
  assert.equal(classify(pr('qdrant/examples', 'Update readme')), 'Pathfinder');
  assert.equal(classify(pr('qdrant/landing_page', 'hybrid cloud backup')), 'Knowledge Architect');
  assert.equal(classify(pr('qdrant/qdrant', 'Update things', ['bug'])), 'Bug Hunter');
  assert.equal(
    classify(pr('qdrant/landing_page', 'Simplify the docs navigation menu')),
    'Experience Designer',
  );
  assert.equal(
    classify(pr('qdrant/landing_page', 'Polish the homepage hero copy')),
    'Experience Designer',
  );
  assert.equal(classify(pr('qdrant/landing_page', 'Beginner Course polish')), 'Pathfinder');
  assert.equal(classify(pr('qdrant/qdrant', 'Reduce search latency')), 'Speed Seeker');
  const s = summarize(
    [pr('qdrant/go-client', 'a'), pr('qdrant/go-client', 'b'), pr('qdrant/qdrant', 'c')],
    0,
  );
  assert.equal(s.evidence, '2 of 3 PRs, mostly in qdrant/go-client');
});
