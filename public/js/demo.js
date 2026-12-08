import { summarize } from './archetypes.js';
export function exampleStory() {
  const prs = [
    'docs: explain vector search',
    'docs: add filtering guide',
    'fix: handle empty queries',
    'feat: add integration example',
  ].map((title, i) => ({
    title,
    number: i + 1,
    html_url: 'https://github.com/qdrant',
    repository_url: 'https://api.github.com/repos/qdrant/example',
    created_at: `2026-0${i + 1}-10T12:00:00Z`,
    pull_request: { merged_at: '2026-06-01T12:00:00Z' },
  }));
  return {
    demo: true,
    user: { login: 'vector-explorer', name: 'Example contributor' },
    period: 'all',
    prs,
    issues: [],
    prCount: 4,
    issueCount: 2,
    mergedCount: 4,
    first: prs[0],
    star: { status: 'found', date: '2026-01-01T00:00:00Z' },
    reviewers: [['example-reviewer', 2]],
    reviewedPrs: 4,
    reviewersComplete: true,
    warnings: [],
    ...summarize(prs, 2),
  };
}
