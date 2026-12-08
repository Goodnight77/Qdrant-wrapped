# Security

The app reads public GitHub data through a scoped, read-only proxy. The token lives on the server: `GITHUB_TOKEN` (a sensitive Vercel environment variable in production) or the developer's GitHub CLI login locally. It is never returned to the browser or logged.

Only public Qdrant searches, user profiles, stars, social links and reviews of confirmed public `qdrant/*` and `qdrant-labs/*` repositories are allowed. Production uses a fine-grained token with public read-only access, CDN caching of complete public responses, cross-site rejection and a per-IP request limit. See [architecture.md](docs/architecture.md#deployment).

Do not run the local server on a public interface or through a tunnel with personal credentials.

If you discover a credential exposure or another sensitive vulnerability, do not publish secrets or exploit details in an issue. Use the repository's private vulnerability-reporting channel if enabled, or contact the repository owner privately.
