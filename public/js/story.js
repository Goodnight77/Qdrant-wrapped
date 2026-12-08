import { workBreakdown } from './work-breakdown.js';
import { reviewerProfiles } from './community-socials.js';
import { escape, avatarUrl, evidenceBadge, summaryStats, summaryTrace } from './presentation.js';
const date = (value) =>
  new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
const repo = (pr) => pr.repository_url.split('/').slice(-2).join('/');
const safeLink = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'github.com'
      ? escape(url.href)
      : 'https://github.com/qdrant';
  } catch {
    return 'https://github.com/qdrant';
  }
};
const item = (pr) =>
  `<a class="item" target="_blank" rel="noopener noreferrer" href="${safeLink(pr.html_url)}"><b>${escape(pr.title)}</b><small>${escape(repo(pr))} · #${pr.number}</small></a>`;
const stat = (number, label) =>
  `<div class="stat"><strong>${number}</strong><span>${label}</span></div>`;

export function renderStory(data, step, revealed, cardView = 'archetype') {
  const avatar = (login, cls = 'profile-avatar') =>
    data.demo
      ? `<div class="${cls} avatar-placeholder" aria-label="Example avatar">Q</div>`
      : `<img class="${cls}" src="${avatarUrl(login)}" alt="${escape(login)}’s GitHub avatar" width="104" height="104" referrerpolicy="no-referrer">`;
  const emblem =
    '<svg class="archetype-emblem" viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="m32 8 23 13-23 13L9 21 32 8Zm-23 24 23 13 23-13M9 43l23 13 23-13" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function frame(kicker, body) {
    return `<p class="kicker">${kicker}</p>${body}<p class="slide-foot">Qdrant Wrapped · @${escape(data.user.login)} · ${data.period === 'all' ? 'All time' : data.period}</p>`;
  }
  const counts = `<div class="stats">${stat(data.prCount, 'PRs opened')}${stat(data.mergedCount, 'PRs merged')}${stat(data.issueCount, 'Issues opened')}${stat(new Set(data.prs.map(repo)).size, 'Repos in PR sample')}</div>`;
  let content;
  switch (step) {
    case 0:
      content = frame(
        'YOUR CONTRIBUTIONS, CONNECTED',
        `<div class="terminal">github.lookup("${escape(data.user.login)}")<br>public_activity: loaded<br>story: ready</div><h2>You’re part of<br>something <span class="accent">bigger.</span></h2><p>Let’s connect the contributions behind your Qdrant story.</p><span class="badge">${data.period === 'all' ? 'Your journey so far' : data.period + ' in review'}</span>`,
      );
      break;
    case 1:
      content = frame(
        'WHERE IT BEGAN',
        data.first
          ? `<h2>Every journey starts<br>with a pull request.</h2><p>Your earliest public PR in the Qdrant and Qdrant Labs organizations:</p><h3 class="accent">${date(data.first.created_at)}</h3>${item(data.first)}<p>A first step worth remembering.</p>`
          : `<h2>Your first PR is<br>still ahead.</h2><p>We didn’t find an authored public PR in qdrant/* or qdrant-labs/*. Exploring, asking questions and learning are good places to start.</p><a class="item" href="https://github.com/qdrant/qdrant/contribute" target="_blank" rel="noopener noreferrer">Explore contribution opportunities</a>`,
      );
      break;
    case 2:
      content = frame(
        'YOUR IMPACT',
        `<h2>Small changes.<br><span class="accent">Lasting impact.</span></h2>${counts}<p class="small">Opened counts use creation date. Merged counts use merge date, so they may include PRs opened earlier. Repo count covers sampled PRs only.</p>${data.warnings.map((w) => `<p class="small">${escape(w)}</p>`).join('')}<a class="sources" target="_blank" rel="noopener noreferrer" href="https://github.com/search?q=${encodeURIComponent(`author:${data.user.login} org:qdrant is:pr`)}&type=pullrequests">Explore the source on GitHub</a>`,
      );
      break;
    case 3: {
      const slices = workBreakdown(data.categories);
      const gradient = slices
        .map((slice) => `${slice.color} ${slice.start}deg ${slice.end}deg`)
        .join(',');
      const description = slices.map((slice) => `${slice.label}: ${slice.percent}%`).join(', ');
      content = frame(
        'WHAT YOU BUILT',
        `<p class="work-total">${data.prs.length} PRs, by type</p>${slices.length ? `<div class="work-breakdown"><div class="work-pie" role="img" aria-label="${escape(description)}" style="background:conic-gradient(${gradient})"></div><ul class="work-legend">${slices.map((slice) => `<li><span class="work-swatch" style="background:${slice.color}"></span><span>${slice.label}</span><strong>${slice.percent}%</strong></li>`).join('')}</ul></div><p class="work-caption">Every fix, example and guide you contributed.</p>` : '<h2>Your first chapter<br>is still ahead.</h2><p>Your contributions will shape this chart.</p>'}${data.prCount > data.prs.length ? `<p class="small">Based on the earliest ${data.prs.length} PRs in this timeframe.</p>` : ''}`,
      );
      break;
    }
    case 4:
      content = frame(
        'IN THE COMMUNITY',
        `<h2>Good questions<br>move us forward.</h2><div class="big-number">${data.issueCount}</div><p>Public issues opened ${data.period === 'all' ? 'across your journey' : 'in ' + data.period}.</p>${data.issues.slice(0, 3).map(item).join('')}<p class="small">Showing up to three earliest issues in the selected timeframe. Discussions, comments and external integration repos aren’t included.</p>`,
      );
      break;
    case 5:
      content = frame(
        'STARGAZER',
        `<div class="medallion star-medallion" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="m16 4 3.7 7.5 8.3 1.2-6 5.8 1.4 8.2L16 22.8l-7.4 3.9L10 18.5l-6-5.8 8.3-1.2L16 4Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></div><h2>${data.star.status === 'found' ? 'Thanks for the<br>star.' : data.star.status === 'unknown' ? 'Let’s check<br>your star again.' : 'There’s more than<br>one way to belong.'}</h2><p>${data.star.status === 'found' ? `You starred Qdrant on <strong class="accent">${date(data.star.date)}</strong>. Every star helps more developers find it.` : data.star.status === 'unknown' ? escape(data.star.reason || 'GitHub could not complete this lookup.') : 'We checked your current public starred repositories and didn’t find qdrant/qdrant. Your contributions matter with or without a star.'}</p>${data.star.status === 'unknown' ? '<button class="primary" id="retry-star">Check my star again</button>' : ''}`,
      );
      break;
    case 6: {
      const top = data.reviewers[0];
      const profiles = top
        ? reviewerProfiles(top[0], data.topReviewerTwitter, data.topReviewerLinkedIn)
        : {};
      const thanks = !data.demo
        ? `<div class="reviewer-actions">${profiles.x ? `<a class="primary" href="${escape(profiles.x)}" target="_blank" rel="noopener noreferrer">Thank on X</a>` : ''}${profiles.linkedin ? `<a class="primary" href="${escape(profiles.linkedin)}" target="_blank" rel="noopener noreferrer">Thank on LinkedIn</a>` : ''}</div>`
        : '';
      const tied = top && data.reviewers.filter(([, n]) => n === top[1]).length > 1;
      content = frame(
        'SOMEONE HAD YOUR BACK',
        data.reviewersComplete && top
          ? `<h2>Great code.<br>Even better company.</h2><p>${tied ? 'One of your most frequent reviewers' : 'Your most frequent reviewer'} was…</p><div class="reviewer-hero">${avatar(top[0], 'reviewer-avatar')}<a class="reviewer" target="_blank" rel="noopener noreferrer" href="https://github.com/${encodeURIComponent(top[0])}">@${escape(top[0])}</a></div><p>They showed up for <strong class="accent">${top[1]} of your merged PRs</strong>.<br>Good feedback leaves a lasting mark.</p>${thanks}`
          : `<h2>${data.reviewersComplete ? 'Your next connection<br>is waiting.' : 'Your review story<br>needs another look.'}</h2><p>${data.reviewersComplete ? 'No human reviews were found on your merged PRs in this timeframe.' : escape(data.reviewError || 'GitHub did not return the complete review history. We won’t guess your top reviewer.')}</p>`,
      );
      break;
    }
    case 7:
      content = revealed
        ? frame(
            'YOUR CONTRIBUTIONS HAVE A SIGNATURE',
            `<div class="archetype-reveal reveal-enter">${avatar(data.user.login)}<p class="reveal-handle">@${escape(data.user.login)}, you are a</p>${emblem}<h2 class="archetype-name">${escape(data.archetype[0])}</h2><p class="archetype-description">${escape(data.archetype[1])}</p><span class="badge">${escape(evidenceBadge(data))}</span></div>`,
          )
        : frame(
            'ONE LAST THING…',
            `<div class="suspense"><div class="mystery-seal"><img src="./assets/qdrant-mark.svg" alt=""><span>?</span></div><p class="reveal-handle">@${escape(data.user.login)}</p><h2>Your contributions<br>left a pattern.</h2><p>The fixes. The ideas. The moments you showed up.<br>They tell us what kind of builder you are.</p><p class="suspense-question">Ready to find out?</p><button class="primary reveal-button" id="reveal">Reveal my archetype</button></div>`,
          );
      break;
    case 8: {
      const summary = cardView === 'summary';
      content = `<div class="card-carousel" role="region" aria-label="Share card views"><div class="share-card ${summary ? 'summary-card' : ''}"><div class="card-brand"><img class="share-logo" src="./assets/qdrant-logo.svg" alt="Qdrant"><span>Wrapped${data.demo ? ' · EXAMPLE' : ''}</span></div><div class="card-identity">${avatar(data.user.login)}<p class="reveal-handle">@${escape(data.user.login)} is a</p></div>${summary ? '' : emblem}<h2 class="archetype-name">${escape(data.archetype[0])}</h2><p class="archetype-description">${escape(data.archetype[1])}</p>${
        summary
          ? `<div class="summary-stats">${summaryStats(data)
              .map(([value, label]) => `<div><b>${value}</b><small>${label}</small></div>`)
              .join(
                '',
              )}</div><div class="summary-trace"><p>YOUR CONTRIBUTION TRAIL</p>${summaryTrace(data)
              .map(
                ([label, value]) =>
                  `<div><span>${escape(label)}</span><strong>${escape(value)}</strong></div>`,
              )
              .join('')}</div>`
          : `<span class="badge">${escape(evidenceBadge(data))}</span>`
      }<div class="card-bottom"><span>${data.period === 'all' ? 'THE JOURNEY SO FAR' : data.period}<small>Qdrant Wrapped</small></span><span>#QdrantWrapped<small>Community edition</small></span></div></div><button class="card-arrow card-arrow-prev" id="card-prev" aria-label="Previous card view">←</button><button class="card-arrow card-arrow-next" id="card-next" aria-label="Next card view">→</button></div><div class="card-view-picker"><div><button id="card-archetype" aria-label="Show archetype card" aria-pressed="${!summary}" class="${summary ? '' : 'selected'}"></button><button id="card-summary" aria-label="Show summary card" aria-pressed="${summary}" class="${summary ? 'selected' : ''}"></button></div><p aria-live="polite">${summary ? 'SUMMARY' : 'ARCHETYPE'}</p></div><div class="share-actions"><button class="primary" id="download">Save image</button><button class="secondary" id="copy">Copy story</button></div><div class="social-actions"><button id="share-x" class="social-button">Post on X</button><button id="share-linkedin" class="social-button">Share on LinkedIn</button><button id="share-image" class="social-button" hidden>Share image + link</button></div>`;
      break;
    }
  }

  return content;
}
