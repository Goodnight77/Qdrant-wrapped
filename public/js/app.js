import { renderStory } from './story.js';
import { createCardImage } from './card.js';
import { archetypes } from './archetypes.js';
import { loadStory, loadStar, parseHandle } from './github.js';
import { profileShareUrl, shareText, socialIntent } from './share.js';
const $ = (id) => document.getElementById(id);
const shareOrigin = document.querySelector?.('link[rel="canonical"]')?.href;
const shareUrl = () => profileShareUrl(location, data, shareOrigin && new URL(shareOrigin).origin);
let data,
  step = 0,
  controller,
  revealed = false;
let preparedCard = null;
let cardView = 'archetype';
let loadingKey = '';
const loadingPhases = [
  'Finding you',
  'Gathering your impact',
  'Connecting your community',
  'Preparing your reveal',
];
function updateLoading(message) {
  let phase = message.includes('profile') ? 0 : message.includes('pull requests') ? 1 : 2;
  const title =
    phase === 0
      ? 'Finding your place in the vectors.'
      : phase === 1
        ? 'Every contribution adds up.'
        : message.includes('reviewer')
          ? 'Finding the people who had your back.'
          : 'Connecting the dots in your story.';
  const reviewProgress = message.match(/PR (\d+) of (\d+)/);
  const completion = reviewProgress ? Number(reviewProgress[1]) / Number(reviewProgress[2]) : 0;
  const key = `${title}:${Math.floor(completion * 8)}`;
  if (key === loadingKey) return;
  loadingKey = key;
  $('status').textContent = '';
  $('loading-panel').innerHTML =
    `<div class="loading-orbit"><img src="./assets/qdrant-mark.svg" alt=""><i></i></div><p class="kicker">YOUR QDRANT STORY</p><h2>${title}</h2><div class="loading-track" role="progressbar" aria-label="Building your story" aria-valuetext="${loadingPhases[phase]}"><span style="width:${reviewProgress ? 72 + completion * 24 : [15, 38, 66, 100][phase]}%"></span></div><ol class="loading-phases">${loadingPhases.map((name, i) => `<li class="${i < phase ? 'done' : i === phase ? 'current' : ''}"><span>${i < phase ? '✓' : i === phase ? '◌' : '·'}</span>${name}</li>`).join('')}</ol><p class="loading-note">Real contributions. A story that’s uniquely yours.</p>`;
}
const titles = [
  'Your run',
  'Where it began',
  'Your impact',
  'What you built',
  'In the community',
  'Stargazer',
  'Your companions',
  'Your archetype',
  'Your card',
];
function render() {
  $('progress').innerHTML = titles
    .map(
      (title, i) =>
        `<span class="${i <= step ? 'active' : ''}" aria-label="Chapter ${i + 1}: ${title}" ${i === step ? 'aria-current="step"' : ''}></span>`,
    )
    .join('');
  const content = renderStory(data, step, revealed, cardView);
  $('slide').innerHTML = content;
  $('chapter').textContent = `${step + 1} / ${titles.length}`;
  $('previous').disabled = step === 0;
  $('next').disabled = step === titles.length - 1;
  $('next').textContent = step === 7 ? 'Make my card' : 'Continue';
  $('next').hidden = step === 7 && !revealed;
  $('share-status').textContent = '';
  $('download')?.addEventListener('click', download);
  $('copy')?.addEventListener('click', copy);
  $('share-x')?.addEventListener('click', () => openSocial('x'));
  $('share-linkedin')?.addEventListener('click', () => openSocial('linkedin'));
  $('share-image')?.addEventListener('click', shareImage);
  for (const [id, view] of [
    ['card-prev', cardView === 'summary' ? 'archetype' : 'summary'],
    ['card-next', cardView === 'summary' ? 'archetype' : 'summary'],
    ['card-archetype', 'archetype'],
    ['card-summary', 'summary'],
  ]) {
    $(id)?.addEventListener('click', () => {
      cardView = view;
      preparedCard = null;
      render();
      $(id)?.focus();
    });
  }
  if (step === 8 && navigator.share && navigator.canShare) download(false);
  $('reveal')?.addEventListener('click', spin);
  $('retry-star')?.addEventListener('click', async () => {
    const button = $('retry-star');
    button.disabled = true;
    try {
      data.star = await loadStar(data.user.login, {
        signal: AbortSignal.timeout(90000),
        onProgress: (text) => ($('share-status').textContent = text),
      });
      render();
    } catch {
      $('share-status').textContent = 'The lookup timed out. Please retry.';
      button.disabled = false;
    }
  });
}
let spinId = 0;
// Roulette: archetype names flash by, slow down and land on the real one.
function spin() {
  const id = ++spinId;
  const final = data.archetype[0];
  const finish = () => {
    if (id !== spinId || step !== 7) return;
    revealed = true;
    render();
    $('slide').focus();
  };
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return finish();
  const others = archetypes.map(([name]) => name).filter((name) => name !== final);
  const names = Array.from({ length: 19 }, (_, i) => others[i % others.length]);
  names.push(final);
  $('slide').innerHTML =
    `<div class="suspense roulette"><p class="reveal-handle">@${data.user.login.replace(/[^\w-]/g, '')}, you are a…</p><div class="roulette-window" aria-hidden="true"><span id="roulette-name"></span></div><p class="suspense-question">Reading your pattern…</p></div>`;
  $('next').hidden = true;
  let i = 0;
  const tick = () => {
    if (id !== spinId || step !== 7) return;
    const name = $('roulette-name');
    if (!name) return;
    name.textContent = names[i];
    name.className = i === names.length - 1 ? 'landed' : 'flash';
    if (++i < names.length) setTimeout(tick, 35 * 1.11 ** i);
    else setTimeout(finish, 600);
  };
  tick();
}
function show(result) {
  spinId++;
  data = result;
  step = 0;
  revealed = false;
  cardView = 'archetype';
  preparedCard = null;
  $('welcome').hidden = true;
  $('story').hidden = false;
  $('identity').textContent = `@${data.user.login}`;
  $('demo-notice').hidden = !data.demo;
  render();
  $('slide').focus();
  window.scrollTo({ top: 0, behavior: 'instant' });
}
async function lookup() {
  let handle;
  try {
    handle = parseHandle($('handle').value);
  } catch (error) {
    $('status').textContent = error.message;
    return;
  }
  controller?.abort();
  controller = new AbortController();
  const currentController = controller;
  const timeout = setTimeout(() => currentController.abort(), 240000);
  $('submit').disabled = true;
  $('submit').textContent = 'Finding your story…';
  loadingKey = '';
  $('welcome').classList.add('is-loading');
  $('loading-panel').hidden = false;
  try {
    const result = await loadStory(handle, $('period').value, {
      signal: controller.signal,
      onProgress: updateLoading,
    });
    show(result);
    history.replaceState(null, '', `#/${result.user.login}?period=${result.period}`);
  } catch (error) {
    $('status').textContent =
      error.name === 'AbortError'
        ? 'The request timed out. Please try again.'
        : error.message.includes('fetch')
          ? 'Couldn’t reach GitHub. Check your connection and try again.'
          : error.message;
  } finally {
    clearTimeout(timeout);
    $('submit').disabled = false;
    $('submit').textContent = 'Find my story';
    $('welcome').classList.remove('is-loading');
    $('loading-panel').hidden = true;
  }
}
$('lookup').addEventListener('submit', (event) => {
  event.preventDefault();
  lookup();
});
$('restart').addEventListener('click', () => {
  $('story').hidden = true;
  $('welcome').hidden = false;
  $('status').textContent = '';
  history.replaceState(null, '', location.pathname);
  $('handle').focus();
});
function move(index) {
  spinId++;
  step = Math.max(0, Math.min(titles.length - 1, index));
  if (step === 8 && !revealed) step = 7;
  render();
  $('slide').focus();
}
$('previous').addEventListener('click', () => move(step - 1));
$('next').addEventListener('click', () => move(step + 1));
$('story').addEventListener('keydown', (event) => {
  if (step === 8 && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
    event.preventDefault();
    $('card-next').click();
    return;
  }
  if (event.key === 'ArrowRight') {
    event.preventDefault();
    move(step + 1);
  }
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    move(step - 1);
  }
});
async function copy() {
  const text = shareText(data, shareUrl());
  try {
    await navigator.clipboard.writeText(text);
    $('share-status').textContent = 'Post copied. Paste it wherever you want to share it.';
  } catch {
    $('share-status').textContent = text;
  }
}
async function openSocial(platform) {
  const url = shareUrl();
  if (platform === 'linkedin') {
    $('linkedin-post').value = shareText(data, url);
    $('linkedin-open').href = socialIntent(platform, data, url);
    $('linkedin-status').textContent = '';
    $('linkedin-copy').textContent = 'Copy post';
    $('linkedin-dialog').showModal();
    return;
  }
  window.open(socialIntent(platform, data, url), '_blank', 'noopener,noreferrer');
  try {
    await navigator.clipboard.writeText(shareText(data, url));
  } catch {}
  $('share-status').textContent = 'Opened X draft.';
}
$('linkedin-close').addEventListener('click', () => $('linkedin-dialog').close());
// Close on backdrop clicks: they target the dialog but land outside its box.
$('linkedin-dialog').addEventListener('click', (event) => {
  const dialog = $('linkedin-dialog');
  const box = dialog.getBoundingClientRect();
  const outside =
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom;
  if (event.target === dialog && outside) dialog.close();
});
// Keep the composer link in sync with edits, and copy the post as a fallback when opening.
$('linkedin-post').addEventListener('input', () => {
  $('linkedin-open').href =
    `https://www.linkedin.com/feed/?${new URLSearchParams({ shareActive: 'true', text: $('linkedin-post').value })}`;
});
$('linkedin-open').addEventListener('click', () => {
  navigator.clipboard?.writeText($('linkedin-post').value).catch(() => {});
});
$('linkedin-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('linkedin-post').value);
    $('linkedin-copy').textContent = 'Copied ✓';
    $('linkedin-status').textContent = 'Open LinkedIn and paste with Ctrl+V (⌘V on Mac).';
  } catch {
    $('linkedin-post').focus();
    $('linkedin-post').select();
    $('linkedin-status').textContent = 'Press Ctrl+C (⌘C on Mac) to copy the selected post.';
  }
});
async function shareImage() {
  if (!preparedCard || preparedCard.data !== data || preparedCard.view !== cardView) return;
  const url = shareUrl();
  const file = new File([preparedCard.blob], `qdrant-wrapped-${data.user.login}-${cardView}.png`, {
    type: 'image/png',
  });
  try {
    await navigator.share({
      title: 'My Qdrant Wrapped',
      // Link goes in the text: many share targets drop `url` when files are attached.
      text: shareText(data, url),
      files: [file],
    });
    $('share-status').textContent = 'Shared through your device.';
  } catch (error) {
    if (error.name !== 'AbortError')
      $('share-status').textContent =
        'Image sharing isn’t available here. Use Save image and attach it to your post.';
  }
}
async function download(save = true) {
  const button = $('download');
  button.disabled = true;
  button.textContent = 'Preparing image…';
  const card = data;
  const view = cardView;
  try {
    const blob = await createCardImage(card, view);
    if (data !== card || cardView !== view) return;
    preparedCard = { data: card, view, blob };
    const file =
      typeof File !== 'undefined'
        ? new File([blob], `qdrant-wrapped-${card.user.login}-${view}.png`, { type: 'image/png' })
        : null;
    if (file && navigator.canShare?.({ files: [file] })) $('share-image').hidden = false;
    if (!save) return blob;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qdrant-wrapped-${card.user.login}-${view}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('share-status').textContent = 'Download started — your card includes your profile photo.';
  } catch (error) {
    $('share-status').textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = 'Save image';
  }
}
const match = location.hash.match(/^#\/([^?]+)(?:\?period=(all|20\d{2}))?$/);
if (match) {
  try {
    $('handle').value = parseHandle(decodeURIComponent(match[1]));
    if (match[2] && [...$('period').options].some((o) => o.value === match[2]))
      $('period').value = match[2];
    lookup();
  } catch {
    $('status').textContent = 'That shared username is invalid.';
  }
}
