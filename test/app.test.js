import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { parseHandle } from '../public/js/github.js';
import { exampleStory } from '../public/js/demo.js';
import { renderStory } from '../public/js/story.js';
import { archetypes } from '../public/js/archetypes.js';
import { profileShareUrl, shareText, socialIntent } from '../public/js/share.js';

function appHarness() {
  const elements = new Map(),
    draws = [],
    downloads = [],
    imageSources = [],
    copied = [],
    opened = [];
  class Element {
    constructor() {
      this.innerHTML = '';
      this.textContent = '';
      this.value = 'all';
      this.hidden = false;
      this.options = [];
      this.events = {};
      this.classList = { add() {}, remove() {} };
    }
    add(option) {
      this.options.push(option);
    }
    addEventListener(type, fn) {
      this.events[type] = fn;
    }
    focus() {}
    showModal() {
      this.open = true;
    }
    close() {
      this.open = false;
    }
    select() {}
    click() {
      downloads.push(this.download);
    }
  }
  const context = new Proxy(
    {
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: (text) => ({ width: text.length * 18 }),
      drawImage: (image) => draws.push(image.src),
    },
    { get: (obj, key) => (key in obj ? obj[key] : () => {}) },
  );
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new Element());
      return elements.get(id);
    },
    createElement(name) {
      if (name === 'canvas')
        return { getContext: () => context, toBlob: (fn) => fn(new Blob(['test-image'])) };
      return new Element();
    },
  };
  class Image {
    set src(value) {
      this._src = value;
      imageSources.push(value);
      queueMicrotask(() => this.onload());
    }
    get src() {
      return this._src;
    }
  }
  const source = readFileSync(new URL('../public/js/app.js', import.meta.url), 'utf8').replace(
    /^import[\s\S]*?;\r?\n/gm,
    '',
  );
  const sandbox = {
    document,
    Image,
    Option: class {
      constructor(label, value) {
        this.value = value;
      }
    },
    exampleStory,
    archetypes,
    parseHandle,
    renderStory,
    profileShareUrl,
    shareText,
    socialIntent,
    loadStory: async () => {},
    loadStar: async () => {},
    location: {
      hash: '',
      pathname: '/',
      protocol: 'http:',
      hostname: '127.0.0.1',
      origin: 'http://127.0.0.1:4323',
    },
    history: { replaceState() {} },
    window: {
      scrollTo() {},
      open(url) {
        opened.push(url);
      },
    },
    navigator: {
      clipboard: {
        async writeText(text) {
          copied.push(text);
        },
      },
    },
    URL,
    Blob,
    AbortController,
    AbortSignal,
    setTimeout: (fn) => {
      fn();
      return 1;
    },
    clearTimeout() {},
    queueMicrotask,
    console,
  };
  const cardSource = readFileSync(new URL('../public/js/card.js', import.meta.url), 'utf8')
    .replace(/^import[\s\S]*?;\r?\n/gm, '')
    .replace('export async function', 'async function');
  const helpers = readFileSync(
    new URL('../public/js/presentation.js', import.meta.url),
    'utf8',
  ).replaceAll('export const', 'const');
  vm.runInNewContext(
    helpers + cardSource + '\nglobalThis.createCardImage=createCardImage;',
    sandbox,
  );
  vm.runInNewContext(source + '\nglobalThis.harness={show,move,download};', sandbox);
  return { ...sandbox.harness, elements, draws, downloads, imageSources, copied, opened };
}
test('archetype remains hidden until explicit reveal, including chapter navigation', () => {
  const app = appHarness();
  const story = exampleStory();
  app.show(story);
  app.move(7);
  assert.ok(app.elements.get('slide').innerHTML.includes('Reveal my archetype'));
  assert.ok(!app.elements.get('slide').innerHTML.includes(story.archetype[0]));
  app.move(8);
  assert.ok(!app.elements.get('slide').innerHTML.includes(story.archetype[0]));
  app.elements.get('reveal').events.click();
  assert.ok(app.elements.get('slide').innerHTML.includes(story.archetype[0]));
  assert.equal(app.elements.get('next').textContent, 'Make my card');
  app.move(8);
  assert.ok(app.elements.get('slide').innerHTML.includes('Save image'));
});
test('real profile PNG export waits for and draws the avatar and official logo', async () => {
  const app = appHarness();
  const story = { ...exampleStory(), demo: false, user: { login: 'Goodnight77' } };
  app.show(story);
  await app.download();
  assert.ok(app.imageSources.includes('/api/avatar/Goodnight77'));
  assert.ok(app.draws.includes('/api/avatar/Goodnight77'));
  assert.ok(app.draws.includes('./assets/qdrant-logo.svg'));
  assert.deepEqual(app.downloads, ['qdrant-wrapped-Goodnight77-archetype.png']);
});
test('external issue titles render as escaped text', () => {
  const app = appHarness();
  const story = exampleStory();
  story.issues = [
    {
      title: '<script>alert(1)</script>',
      number: 1,
      repository_url: 'https://api.github.com/repos/qdrant/qdrant',
      html_url: 'javascript:alert(1)',
    },
  ];
  app.show(story);
  app.move(4);
  const html = app.elements.get('slide').innerHTML;
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('javascript:'));
});

test('LinkedIn shows the editable post before opening any external page', async () => {
  const app = appHarness();
  app.show({ ...exampleStory(), demo: false, user: { login: 'Goodnight77' } });
  await app.elements.get('share-linkedin').events.click();
  assert.equal(app.elements.get('linkedin-dialog').open, true);
  assert.match(app.elements.get('linkedin-post').value, /My Qdrant Wrapped/);
  assert.equal(app.opened.length, 0);
  app.elements.get('linkedin-post').value = 'My edited post';
  await app.elements.get('linkedin-copy').events.click();
  assert.deepEqual(app.copied, ['My edited post']);
  assert.match(app.elements.get('linkedin-open').href, /linkedin.com/);
});

test('reviewer buttons open supplied profiles without inventing an X account', () => {
  const story = { ...exampleStory(), demo: false, reviewers: [['anush008', 13]] };
  const anush = renderStory(story, 6, false);
  assert.match(anush, /href="https:\/\/www.linkedin.com\/in\/anush008\/"/);
  assert.ok(!anush.includes('Thank on X'));
  const steve = renderStory({ ...story, reviewers: [['szabosteve', 3]] }, 6, false);
  assert.ok(steve.includes('https://www.linkedin.com/in/szabosteve/'));
});

test('card carousel switches layouts and exports the selected view with an avatar', async () => {
  const app = appHarness();
  app.show({ ...exampleStory(), demo: false, user: { login: 'Goodnight77' } });
  app.move(7);
  app.elements.get('reveal').events.click();
  app.move(8);
  assert.ok(!app.elements.get('slide').innerHTML.includes('YOUR CONTRIBUTION TRAIL'));
  app.elements.get('card-next').events.click();
  assert.ok(app.elements.get('slide').innerHTML.includes('YOUR CONTRIBUTION TRAIL'));
  await app.download();
  assert.deepEqual(app.downloads, ['qdrant-wrapped-Goodnight77-summary.png']);
  assert.ok(app.draws.includes('/api/avatar/Goodnight77'));
  app.elements.get('card-prev').events.click();
  assert.ok(!app.elements.get('slide').innerHTML.includes('YOUR CONTRIBUTION TRAIL'));
});
