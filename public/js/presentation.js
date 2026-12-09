export const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
export const avatarUrl = (login) => `https://github.com/${encodeURIComponent(login)}.png?size=256`;
export const evidenceBadge = (data) => {
  const match = data.categories.find(([name]) => name === data.archetype[0]);
  return match
    ? data.evidence?.includes('mostly in')
      ? data.evidence
      : `${match[1]} PRs behind your archetype`
    : data.issueCount
      ? `${data.issueCount} issues that started a conversation`
      : 'Your next chapter starts here';
};

export const summaryStats = (data) => [
  [data.mergedCount, 'Merged PRs'],
  [data.prCount, 'PRs opened'],
  [data.issueCount, 'Issues opened'],
];
export const summaryTrace = (data) => [
  [
    'First PR',
    data.first
      ? new Date(data.first.created_at).toLocaleDateString('en-GB', {
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : 'Still ahead',
  ],
  [
    'Starred qdrant/qdrant',
    data.star.status === 'found'
      ? new Date(data.star.date).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : data.star.status === 'unknown'
        ? 'Not confirmed'
        : 'Not found',
  ],
  [
    'Top reviewer',
    data.reviewersComplete && data.reviewers.length ? '@' + data.reviewers[0][0] : 'Not available',
  ],
  ['Your signature', evidenceBadge(data)],
];
