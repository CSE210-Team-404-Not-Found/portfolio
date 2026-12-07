# Portfolio client

The web app: a React single-page app that reads portfolios and projects straight from
people's PDSes and writes to the signed-in person's own. The root README says how to run
it, and `docs/` explains how the pieces fit together.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Generates the lexicon types and starts Vite against the real network |
| `npm run dev:docker` | The same, against the local network from `docs/local-network.md` |
| `npm test` | Unit and component tests (Vitest) |
| `npm run coverage` | The tests with a coverage report in `coverage/` |
| `npm run test:e2e` | Browser tests (Playwright) against the local network |
| `npm run lint` | ESLint |
| `npm run build` | Type check and production build |

## Folders

`src/` is layered. Pages sit on top and may import from anything below them. Nothing below
imports from `pages/`; ESLint enforces that.

| Folder | What's in it |
|---|---|
| `pages/` | One folder per route with the page's own components: `login-page/`, `profile-page/`, `project-page/` (with `editor/` and `collaborators/`), `invite-page/`, `review-page/`, `HomePage.tsx` and `NotFoundPage.tsx` |
| `components/` | UI shared by pages: the header, the root layout, the share button, the tab-title hook, and the primitives in `ui/` (buttons, fields, messages, dialog) |
| `profile/` | Someone's Bluesky profile and portfolio profile: the hooks that load and save them |
| `projects/` | Projects: loading, saving and listing them, the description document's schema, and its media |
| `collaboration/` | Collaboration logic with no UI: edit counts, status, finding and copying copies, the review actions. See `docs/collaboration.md` |
| `auth/` | Sign-in with AT Protocol OAuth. See `auth/README.md` |
| `atproto/` | Talking to a PDS and the Bluesky AppView: resolving a DID to its PDS, reading and updating records, blob URLs |
| `query/` | TanStack Query keys and client defaults |
| `lexicons/` | Generated from `../lexicons/` by `npm run lex:build`. Don't edit |
| `test/` | Test setup and `renderAt`, which mounts the app at a route |

`router.ts` maps routes to pages, `App.tsx` wires up the providers, and `main.tsx` mounts it.
