import { avatarRequest, crossSite, proxyRequest, rateLimited } from '../server/github-proxy.mjs';
const respond = ({ status, headers, body }) =>
  new Response(body, { status, headers: { 'X-Wrapped-Proxy': '1', ...headers } });
export async function handle(request, kind) {
  const url = new URL(request.url);
  const headers = Object.fromEntries(request.headers);
  if (crossSite(headers, url.host))
    return respond({ status: 403, headers: {}, body: 'Cross-site requests are not allowed' });
  const ip = (headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (rateLimited(ip))
    return respond({
      status: 429,
      headers: { 'Retry-After': '600', 'Cache-Control': 'no-store' },
      body: JSON.stringify({ message: 'Too many requests. Please try again in a few minutes.' }),
    });
  if (kind === 'avatar') return respond(await avatarRequest(url.searchParams.get('login')));
  // Rewrites keep the visitor's path in the query, e.g. /api/github?path=users/x&page=2.
  const path = url.searchParams.get('path') || '';
  url.searchParams.delete('path');
  const target = new URL(`/api/github/${path}${url.search}`, url.origin);
  return respond(await proxyRequest(target, { token: process.env.GITHUB_TOKEN || '' }));
}
