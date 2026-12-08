import { reviewerXHandle } from './community-socials.js';
// `origin` is the canonical production origin, so preview or alias hosts share the real app link.
export function profileShareUrl(location, data, origin = location.origin) {
  if (
    data.demo ||
    !/^https?:$/.test(location.protocol) ||
    /^(localhost|127(?:\.\d+){3}|\[?::1\]?)$/i.test(location.hostname)
  )
    return '';
  return `${new URL(location.pathname, origin).href}#/${encodeURIComponent(data.user.login)}?period=${data.period}`;
}
export function shareText(data, url = '') {
  let text = `${data.demo ? 'EXAMPLE — ' : ''}My Qdrant Wrapped: ${data.archetype[0]}\n${data.mergedCount} merged PRs${Number.isInteger(data.mergedRepoCount) ? ` across ${data.mergedRepoCount} repos` : ''}. ${data.issueCount} issues opened.\n${data.period === 'all' ? 'My journey so far' : data.period} in Qdrant open source.`;
  if (data.reviewersComplete && data.reviewers[0]) {
    const reviewer = data.reviewers[0][0];
    const x = reviewerXHandle(reviewer, data.topReviewerTwitter);
    text += `\n\nThanks for the reviews, ${x ? '@' + x : reviewer + ' (GitHub)'}!`;
  }
  text += '\n\n@qdrant_engine #QdrantWrapped';
  if (url) text += '\n' + url;
  return text;
}
export function socialIntent(platform, data, url = '') {
  if (platform === 'x')
    return `https://x.com/intent/post?${new URLSearchParams({ text: shareText(data), ...(url ? { url } : {}) })}`;
  // LinkedIn does not document composer prefill; the dialog's Copy post is the fallback.
  return `https://www.linkedin.com/feed/?${new URLSearchParams({ shareActive: 'true', text: shareText(data, url) })}`;
}
