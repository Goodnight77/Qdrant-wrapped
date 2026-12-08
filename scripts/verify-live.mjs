import { loadStory } from '../public/js/github.js';
const localFetch = (input, options) => {
  const url = new URL(input);
  return fetch(`http://127.0.0.1:4323/api/github${url.pathname}${url.search}`, options);
};
const result = await loadStory('Goodnight77', 'all', {
  fetcher: localFetch,
  signal: AbortSignal.timeout(240000),
  onProgress: console.log,
});
console.log(
  JSON.stringify(
    {
      login: result.user.login,
      prs: result.prCount,
      merged: result.mergedCount,
      issues: result.issueCount,
      star: result.star,
      topReviewer: result.reviewers[0],
      reviewedPrs: result.reviewedPrs,
      reviewersComplete: result.reviewersComplete,
      reviewError: result.reviewError,
      archetype: result.archetype[0],
    },
    null,
    2,
  ),
);
