import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
test('Vercel config serves public/ and routes both proxies to functions', async () => {
  const config = JSON.parse(await read('vercel.json'));
  assert.equal(config.outputDirectory, 'public');
  const routes = Object.fromEntries(config.rewrites.map((r) => [r.source, r.destination]));
  assert.equal(routes['/api/github/:path*'], '/api/github?path=:path*');
  assert.equal(routes['/api/avatar/:login'], '/api/avatar?login=:login');
});
test('deployment excludes local-only files and client code never reads the token', async () => {
  const ignore = (await read('.vercelignore')).split(/\r?\n/);
  for (const entry of ['node_modules', '.env', '.env.*', 'test']) assert.ok(ignore.includes(entry));
  for (const file of ['app.js', 'github.js', 'card.js', 'share.js'])
    assert.ok(!(await read('public/js/' + file)).includes('GITHUB_TOKEN'));
});
