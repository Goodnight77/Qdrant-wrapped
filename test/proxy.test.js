import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allowedGitHub,
  avatarRequest,
  crossSite,
  proxyRequest,
  rateLimited,
} from '../server/github-proxy.mjs';
const url = (path) => new URL(path, 'https://api.github.com');
const local = (path) => new URL('/api/github' + path, 'https://wrapped.example.org');
const reply = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers });
test('proxy allows public profile social links and scoped contribution searches', () => {
  assert.equal(allowedGitHub(url('/users/anush008/social_accounts')), true);
  assert.equal(
    allowedGitHub(
      url(
        '/search/issues?' +
          new URLSearchParams({
            q: 'author:Goodnight77 org:qdrant org:qdrant-labs is:public is:pr',
            page: '1',
          }),
      ),
    ),
    true,
  );
});
test('proxy rejects private, unrelated and unverified repository access', () => {
  assert.equal(allowedGitHub(url('/user')), false);
  assert.equal(
    allowedGitHub(
      url('/search/issues?' + new URLSearchParams({ q: 'author:Goodnight77 org:other is:pr' })),
    ),
    false,
  );
  assert.equal(allowedGitHub(url('/repos/qdrant/private/pulls/1/reviews'), new Set()), false);
  assert.equal(
    allowedGitHub(url('/repos/qdrant/qdrant/pulls/1/reviews'), new Set(['qdrant/qdrant'])),
    true,
  );
});
test('server token is sent to GitHub only, and complete responses are CDN-cacheable', async () => {
  const calls = [];
  const fetcher = async (target, options) => {
    calls.push([target, options.headers.Authorization]);
    return reply({ login: 'tokentest' }, 200, { 'x-ratelimit-remaining': '4999' });
  };
  const result = await proxyRequest(local('/users/tokentest'), { token: 't0k', fetcher });
  assert.equal(result.status, 200);
  assert.equal(calls[0][0], 'https://api.github.com/users/tokentest');
  assert.equal(calls[0][1], 'Bearer t0k');
  assert.match(result.headers['Cache-Control'], /s-maxage=300/);
  assert.equal(result.headers['x-ratelimit-remaining'], '4999');
  assert.ok(!JSON.stringify(result).includes('t0k'));
  await proxyRequest(local('/users/tokentest'), { token: 't0k', fetcher });
  assert.equal(calls.length, 1, 'second request served from cache');
});
test('reviews need a confirmed public qdrant repository; incomplete searches are not cached', async () => {
  const fetcher = async (target) =>
    target.endsWith('/repos/qdrant/secret')
      ? reply({ private: true, owner: { login: 'qdrant' } })
      : target.endsWith('/repos/qdrant/open')
        ? reply({ private: false, owner: { login: 'qdrant' } })
        : target.includes('/search/')
          ? reply({ incomplete_results: true, items: [] })
          : reply([]);
  assert.equal(
    (await proxyRequest(local('/repos/qdrant/secret/pulls/1/reviews'), { fetcher })).status,
    400,
  );
  assert.equal(
    (await proxyRequest(local('/repos/qdrant/open/pulls/1/reviews'), { fetcher })).status,
    200,
  );
  const q = new URLSearchParams({
    q: 'author:incomplete org:qdrant org:qdrant-labs is:public is:pr',
  });
  const search = await proxyRequest(local('/search/issues?' + q), { fetcher });
  assert.equal(search.headers['Cache-Control'], 'no-store');
  assert.equal((await proxyRequest(local('/user'), { fetcher })).status, 400);
});
test('GitHub outages become a generic 503 without internal details', async () => {
  const result = await proxyRequest(local('/users/outage'), {
    fetcher: async () => {
      throw new Error('secret detail');
    },
  });
  assert.equal(result.status, 503);
  assert.ok(!result.body.includes('secret'));
});
test('abuse controls: per-IP rate limit and cross-site rejection', () => {
  const now = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(rateLimited('203.0.113.9', 3, 1000, now), false);
  assert.equal(rateLimited('203.0.113.9', 3, 1000, now), true);
  assert.equal(rateLimited('203.0.113.9', 3, 1000, now + 2000), false);
  assert.equal(crossSite({ 'sec-fetch-site': 'cross-site' }, 'a.org'), true);
  assert.equal(crossSite({ origin: 'https://evil.example' }, 'a.org'), true);
  assert.equal(
    crossSite({ origin: 'https://a.org', 'sec-fetch-site': 'same-origin' }, 'a.org'),
    false,
  );
  assert.equal(crossSite({}, 'a.org'), false);
});
test('avatar proxy validates handles and only returns images', async () => {
  assert.equal((await avatarRequest('../etc')).status, 400);
  const html = async () => new Response('<html>', { headers: { 'content-type': 'text/html' } });
  assert.equal((await avatarRequest('someone', html)).status, 502);
  const png = async () =>
    new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/png' } });
  const ok = await avatarRequest('someone', png);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers['Content-Type'], 'image/png');
});
test('qdrant-labs reviews are allowed; other organizations are not', () => {
  assert.equal(
    allowedGitHub(url('/repos/qdrant-labs/qs/pulls/1/reviews'), new Set(['qdrant-labs/qs'])),
    true,
  );
  assert.equal(allowedGitHub(url('/repos/qdrantx/qs/pulls/1/reviews'), null), false);
  assert.equal(
    allowedGitHub(
      url(
        '/search/issues?' +
          new URLSearchParams({ q: 'author:a org:qdrant org:other is:public is:pr' }),
      ),
    ),
    false,
  );
});
