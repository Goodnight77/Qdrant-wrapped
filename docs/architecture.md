# Architecture and data model

The app uses native ES modules, browser Canvas for PNG export and a small Node.js HTTP server. There is no build step, database or runtime npm dependency. Prettier is a development-only dependency.

## Request flow

1. `app.js` validates the handle and starts a cancellable lookup.
2. `github.js` requests public profile, PR, issue, star and review data.
3. The proxy (`server/github-proxy.mjs`) forwards only allowlisted requests with a server-side token: `GITHUB_TOKEN`, or the GitHub CLI login when running locally. Credentials never enter browser JavaScript.
4. Archetype rules classify each PR by repository first, then GitHub labels, conventional-commit prefixes and title topics. `story.js` renders escaped, deterministic markup.
5. `card.js` loads the logo and avatar and creates a portrait PNG. Sharing opens a draft or device share sheet; it never publishes automatically.

## What counts mean

| Metric             | Definition                                                                          |
| ------------------ | ----------------------------------------------------------------------------------- |
| PRs opened         | Authored public PRs created in the period in `qdrant/*`, `qdrant-labs/*`            |
| PRs merged         | Authored public PRs merged within the selected period, including PRs opened earlier |
| Issues opened      | Authored public issues created within the selected period                           |
| First contribution | Earliest authored public PR by creation date, across all time                       |
| Work breakdown     | One keyword-derived theme per PR in the earliest 100 returned PRs                   |
| Star date          | Current star timestamp for `qdrant/qdrant`; no historical star rank inferred        |
| Top reviewer       | Human who reviewed the most distinct merged PRs in the period                       |

Each reviewer counts once per PR, regardless of review count or review state. Bots and self-reviews are excluded. Ties are resolved alphabetically and labeled as ties. Reviews and merged PRs are fully paginated up to GitHub Search's 1,000-result ceiling. Incomplete history never produces a definitive top reviewer.

External integration repositories, standalone commits, discussions and review-only contribution activity are not counted. Seventeen archetype definitions are present; Code Companion remains reserved until authored-review activity is supported. Archetypes are playful descriptions, not skill assessments.

## Limits and failure handling

Search counts are checked for incomplete results and retried once. Incomplete responses are not cached. Successful API responses have a five-minute in-memory cache, bounded to 250 entries.

Stars are paginated until found or exhausted, within 45 seconds. Review lookups use eight workers and a two-minute budget. Failure of either optional stage leaves the basic story available. An interrupted stage is labeled unavailable; a missing star is reported only after exhausting the list. The overall lookup has a four-minute timeout.

## Social identities and links

The app reads the top reviewer's public GitHub profile and social accounts. Curated, sourced mappings supplement those fields. Missing handles remain missing; public organization membership is not a complete maintainer roster. Entries with an unmatched GitHub identity are not used for tagging.

X drafts support text and a public profile URL. LinkedIn shows an editable draft to copy before opening its composer. Device sharing can include the PNG when supported; otherwise the user downloads and attaches it. Localhost links are omitted. A deployed personalized link preview needs a server-rendered profile route and Open Graph image; URL fragments alone cannot provide that.

## Deployment

The local server binds to `127.0.0.1`, checks the Host header and rejects cross-site requests. It uses `GITHUB_TOKEN` or the GitHub CLI login.

On Vercel, `public/` is static and two functions share the proxy code. Controls:

- `GITHUB_TOKEN` is a sensitive environment variable, read only by the functions; use a fine-grained token with public read-only access.
- Only allowlisted public paths are forwarded. Review lookups require GitHub to confirm the repository is public and owned by `qdrant`.
- Complete successful responses carry `s-maxage=300`, so the CDN shares them across visitors; incomplete searches and errors are never cached.
- Requests marked cross-site or with a foreign `Origin` get 403; responses carry no CORS headers.
- A per-IP limit (900 requests per 10 minutes) runs in each function instance. It is a soft limit; add a Vercel Firewall rate-limit rule if abuse appears.

Personalized links use URL fragments, so link previews show the generic page, not a per-user image.
