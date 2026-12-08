import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { avatarRequest, proxyRequest } from './server/github-proxy.mjs';
let token;
// Local development: GITHUB_TOKEN, else the existing GitHub CLI login. Never sent to the browser.
async function localToken() {
  token ??= process.env.GITHUB_TOKEN
    ? Promise.resolve(process.env.GITHUB_TOKEN)
    : promisify(execFile)('gh', ['auth', 'token'], { windowsHide: true, timeout: 10000 })
        .then(({ stdout }) => stdout.trim())
        .catch(() => '');
  return token;
}
const port = Number(process.env.PORT || 4323);
const files = new Map([
  ['/', ['public/index.html', 'text/html']],
  ['/style.css', ['public/style.css', 'text/css']],
]);
for (const name of [
  'app',
  'github',
  'archetypes',
  'demo',
  'story',
  'card',
  'presentation',
  'share',
  'community-socials',
  'work-breakdown',
])
  files.set('/js/' + name + '.js', ['public/js/' + name + '.js', 'text/javascript']);
for (const name of ['qdrant-logo', 'qdrant-mark'])
  files.set('/assets/' + name + '.svg', ['public/assets/' + name + '.svg', 'image/svg+xml']);
createServer(async (req, res) => {
  if (
    ![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host) ||
    req.headers['sec-fetch-site'] === 'cross-site'
  ) {
    res.writeHead(403);
    res.end('Local access only');
    return;
  }
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end('Method not allowed');
    return;
  }
  const url = new URL(req.url, 'http://localhost');
  const avatar = url.pathname.match(/^\/api\/avatar\/([^/]+)$/);
  if (avatar || url.pathname.startsWith('/api/github/')) {
    const result = avatar
      ? await avatarRequest(avatar[1])
      : await proxyRequest(url, { token: await localToken() });
    res.writeHead(result.status, { 'X-Wrapped-Proxy': '1', ...result.headers });
    res.end(req.method === 'HEAD' ? undefined : result.body);
    return;
  }
  const file = files.get(url.pathname);
  if (!file) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  try {
    const content = await readFile(new URL(file[0], import.meta.url));
    res.writeHead(200, {
      'Content-Type': `${file[1]}; charset=utf-8`,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : content);
  } catch {
    res.writeHead(500);
    res.end('Unable to load application file.');
  }
}).listen(port, '127.0.0.1', () => console.log(`Qdrant Wrapped: http://127.0.0.1:${port}`));
