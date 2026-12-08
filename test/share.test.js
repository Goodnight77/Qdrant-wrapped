import test from 'node:test';
import assert from 'node:assert/strict';
import { profileShareUrl, shareText, socialIntent } from '../public/js/share.js';
import { reviewerXHandle } from '../public/js/community-socials.js';
const data = {
  user: { login: 'Goodnight77' },
  period: '2026',
  archetype: ['Knowledge Architect'],
  mergedCount: 29,
  mergedRepoCount: 5,
  issueCount: 3,
  reviewersComplete: true,
  reviewers: [['anush008', 13]],
};
test('sharing never publishes a localhost link', () => {
  assert.equal(profileShareUrl(new URL('http://127.0.0.1:4323'), data), '');
  assert.equal(profileShareUrl(new URL('http://localhost:4323'), data), '');
  assert.equal(
    profileShareUrl(new URL('https://example.org/'), data),
    'https://example.org/#/Goodnight77?period=2026',
  );
});
test('generated posts use real counts and do not invent reviewer social handles', () => {
  const text = shareText(data);
  assert.match(text, /29 merged PRs across 5 repos/);
  assert.match(text, /anush008 \(GitHub\)/);
  assert.ok(!text.includes('@anush008'));
  assert.match(text, /#QdrantWrapped/);
});
test('X draft includes text and URL; LinkedIn shares the URL', () => {
  const link = 'https://example.org/#/Goodnight77?period=2026';
  const x = new URL(socialIntent('x', data, link));
  assert.equal(x.searchParams.get('url'), link);
  assert.match(x.searchParams.get('text'), /Knowledge Architect/);
  const linkedin = new URL(socialIntent('linkedin', data, link));
  assert.equal(linkedin.searchParams.get('shareActive'), 'true');
  assert.match(linkedin.searchParams.get('text'), /Knowledge Architect/);
  assert.ok(linkedin.searchParams.get('text').endsWith(link));
});
test('verified and supplied handles are mapped without guessing unknown identities', () => {
  assert.equal(reviewerXHandle('Dylancouzon'), 'DylanCouzon');
  assert.equal(reviewerXHandle('GENERALL'), 'generall931');
  assert.equal(reviewerXHandle('anush008'), '');
  assert.equal(reviewerXHandle('someone', 'verified_handle'), 'verified_handle');
  assert.equal(reviewerXHandle('someone', 'bad handle'), '');
});
test('mapped reviewer tag and public link both appear in copied text', () => {
  const text = shareText(
    { ...data, reviewers: [['Dylancouzon', 3]] },
    'https://example.org/#/Goodnight77?period=2026',
  );
  assert.match(text, /@DylanCouzon/);
  assert.ok(text.endsWith('https://example.org/#/Goodnight77?period=2026'));
});
test('canonical origin replaces preview hosts and keeps handle and period', () => {
  assert.equal(
    profileShareUrl(
      new URL('https://qdrant-wrapped-abc123.vercel.app/'),
      { ...data, user: { login: 'someone-else' }, period: 'all' },
      'https://wrapped.example.org',
    ),
    'https://wrapped.example.org/#/someone-else?period=all',
  );
  assert.equal(profileShareUrl(new URL('http://localhost:4323'), data, 'https://x.org'), '');
});
