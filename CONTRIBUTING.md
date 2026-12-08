# Contributing

Qdrant Wrapped turns public contributions into a compact, personal story. Changes should preserve that focus: accurate counts, accessible cards, and a clear distinction between measured activity and playful archetypes.

## Development

1. Install Node.js 22 or 24 and GitHub CLI.
2. Run `npm ci` for development tools. The application has no runtime npm dependencies.
3. Run `gh auth login` if you want live GitHub lookups.
4. Run `npm start` and visit http://127.0.0.1:4323.

Before submitting a change:

```sh
npm run format
npm run verify
```

Tests run offline and do not require credentials. `npm run verify:live` is an optional network check for the example GitHub handle, with the local server running.

## Where to make changes

| Area                                       | Files                                                    |
| ------------------------------------------ | -------------------------------------------------------- |
| Story markup and card layout               | `public/js/story.js`, `public/style.css`                 |
| Navigation, loading and share interactions | `public/js/app.js`                                       |
| PNG export                                 | `public/js/card.js`                                      |
| GitHub collection and pagination           | `public/js/github.js`                                    |
| Archetype rules and work categories        | `public/js/archetypes.js`, `public/js/work-breakdown.js` |
| Social identity mappings                   | `public/js/community-socials.js`                         |
| Local HTTP service and GitHub restrictions | `server.mjs`, `server/github-proxy.mjs`                  |

## Review expectations

- Explain the user-visible change and relevant validation in your pull request.
- Keep PRs focused. Prefer platform APIs and small modules over new frameworks.
- Add meaningful regression tests for data correctness, security or interaction changes.
- Keep all external text escaped and all outbound profile URLs validated.
- Do not infer an X handle from a GitHub username. Include a public source for new identity mappings.
- Do not replace unavailable activity with fictional data. Examples must remain visibly labeled.
- Inspect narrow and wide layouts, keyboard navigation and reduced-motion behavior for visual changes.
- Check that the exported card includes the avatar and matches the visible result.

Never include GitHub tokens, `.env` files, unrelated local data or generated personal exports in a contribution.
