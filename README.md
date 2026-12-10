# Qdrant Wrapped

**Your contributions, connected.** Live at **https://qdrant-wrapped.vercel.app**.

A community-built GitHub contribution story for Qdrant. Enter a username, revisit your first PR, explore your impact, thank your most frequent reviewer, and reveal a personal archetype with a downloadable card.

Inspired by [Haystack Wrapped](https://haystack-wrapped.deepset.ai/), independently implemented with Qdrant branding. This is an unofficial community project.

## Features

- Compact, responsive story cards with keyboard navigation and reduced-motion support.
- All-time and yearly public PR and issue counts.
- Work breakdown pie chart, star date, and top reviewer with profile links.
- A suspenseful archetype reveal and portrait PNG with your GitHub avatar.
- X draft, LinkedIn copy-and-open flow, and device image sharing where supported.

## Run locally

Requirements: **Node.js 22+** and [GitHub CLI](https://cli.github.com/) for live data.

```sh
npm ci
gh auth login
npm start
```

Open **http://127.0.0.1:4323**. For a direct lookup, use `http://127.0.0.1:4323/#/Goodnight77`.

No visitor login, database or runtime npm dependencies are required. The local server uses your GitHub CLI login to read public data; credentials remain on the server.

## Development

```sh
npm test                # Offline regression tests
npm run check           # Syntax checks for every JavaScript module
npm run format          # Consistent formatting
npm run verify          # Syntax, tests and formatting checks
npm run verify:live     # Optional live lookup; requires a running server
```

CI runs the offline checks on Node.js 22 and 24. See [CONTRIBUTING.md](CONTRIBUTING.md) for review guidelines.

## Project structure

```text
public/
  index.html             Entry page and shared dialogs
  style.css              Qdrant theme and responsive story layout
  assets/                Official Qdrant SVGs
  js/
    app.js               UI state, navigation, loading and sharing
    github.js            Public GitHub data collection
    archetypes.js        Contribution classification rules
    story.js             Story-card markup
    work-breakdown.js    Pie-chart categories and percentages
    card.js              Avatar-inclusive PNG rendering
    presentation.js      Shared escaping and display helpers
    share.js             Draft text and social URLs
    community-socials.js Sourced reviewer profile mappings
    demo.js              Fictional story used by tests
server/
  github-proxy.mjs        Scoped GitHub requests and in-memory cache
server.mjs               Loopback HTTP server and asset routes
scripts/                 Syntax and optional live checks
test/                    Offline regression tests
docs/                    Architecture and data definitions
```

## Data accuracy

The app covers authored public activity in the `qdrant` and `qdrant-labs` GitHub organizations. It does not include external integrations, discussions or standalone commits. Headline counts come from GitHub Search; work themes use up to 100 PR titles. Review ranking requires complete merged-PR review data and is withheld if that lookup is incomplete.

Archetypes are playful summaries, not assessments of ability. There are no invented percentile rankings, line counts or release counts. See [data definitions and limits](docs/architecture.md) for precise semantics.

## Sharing and deployment

X opens a generated draft. LinkedIn shows the generated post for copying before opening its composer. The downloaded image includes the contributor's avatar; native image sharing is available on supported devices. Nothing is posted automatically.

Shared posts link to the canonical app URL with the user's handle and period, e.g. `https://qdrant-wrapped.vercel.app/#/Goodnight77?period=2026`. Links are omitted on localhost.

### Deploying to Vercel

`public/` is served statically; `api/github.mjs` and `api/avatar.mjs` run the same allowlisted proxy as the local server. Set a server-side `GITHUB_TOKEN` (a fine-grained token with public read-only access and no permissions) as a sensitive environment variable, then run `vercel deploy --prod`. Update the canonical link in `public/index.html` if the domain changes. See [deployment](docs/architecture.md#deployment) and [security notes](SECURITY.md).

## Brand attribution

Code is released under the [MIT License](LICENSE). Qdrant logos come from the [official brand resources](https://qdrant.tech/brand-resources/). Qdrant names and marks belong to their respective owners. The MIT license covers the code only, not the Qdrant logos or marks. The interface uses amaranth `#DC244C`, neon blue `#6047FF`, and dark `#0B0F19`. No Haystack source code or artwork is included.
