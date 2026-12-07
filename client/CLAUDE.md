# CLAUDE.md

Frontend for the project: React + TypeScript (Vite), Tailwind CSS, TanStack Router, and TanStack Query.

## Principles

- **YAGNI** — Build only what the current task needs. No speculative props, options, config, or abstractions "for later."
- **KISS** — Prefer the simplest solution that works. Plain code over clever code.
- **DRY, but not too early** — Extract shared code once it's repeated about three times, not before. A little duplication beats the wrong abstraction.
- **Small, focused changes** — Touch only what the task requires. Don't refactor, rename, or reformat unrelated code.
- **Match existing patterns** — Before adding something new, look for how the codebase already does it and follow that.
- **No new dependencies** without asking first.
- **Delete dead code** instead of commenting it out.

## Folders

- `README.md` has the folder map. In short: `atproto/` talks to a PDS and the AppView, `profile/`, `projects/` and `collaboration/` hold each feature's hooks and logic, `components/` is shared UI, and `pages/` has one folder per route.
- Pages are the top layer. Nothing outside `src/pages/` imports from it (lint enforces this); move shared code down into a feature folder instead.

## React

- Function components and hooks only.
- Keep components small; split when a component does more than one job.
- Keep state as local as possible. Don't add global state unless it's truly shared.
- Derive values during render instead of syncing them with `useEffect`. Avoid `useEffect` unless you're syncing with something outside React.
- Don't add `useMemo` / `useCallback` unless there's a measured or obvious need.

## TypeScript

- No `any`. Use `unknown` and narrow if the type is genuinely unknown.
- Let inference work; only annotate where it adds clarity (function params, exported APIs).
- Prefer `type` aliases and simple unions over complex generics.
- A DID is a `DidString` (from `@atproto/lex`) from where it enters: the session, Bluesky profiles and search results, and the `$did` route params, which only match a real DID. Take `DidString` downstream instead of casting a `string`.

## TanStack Query

- All server data goes through TanStack Query — don't fetch in `useEffect` or copy query data into `useState`.
- Query keys come from `src/query/keys.ts`; add new ones there so the hooks that load data and the mutations that refresh it stay in step. The client's defaults, such as the stale time, are in `src/query/client.ts`.
- A query that can't run yet (say, before a DID is known) uses `skipToken` as its `queryFn` instead of `enabled: false`, so the loader itself takes definite arguments.
- Invalidate or update the cache after mutations instead of manually refetching.

## TanStack Router

- Add pages as routes in the existing router setup; follow the current route structure. Urls no route matches get `pages/NotFoundPage.tsx`.
- Every page names the browser tab with `useDocumentTitle` from `components/`.
- Use the router's typed `Link`, params, and search params rather than building URLs by hand.

## Tailwind CSS

- Style with Tailwind utility classes. Don't add new CSS files or inline `style` objects unless Tailwind can't do it.
- Don't create wrapper components just to bundle classes; extract a component only when it has real reuse.
- Buttons, text fields, error and loading lines, page messages and the page `<main>` already are shared components in `src/components/ui/`. Use them instead of writing the classes out again.
- Keep class lists readable; group layout, spacing, then visual classes.
- `dark:` variants only apply under a `.dark` class (see `index.css`), and nothing sets it yet. The design is light-only for now, so don't rely on the OS theme.
- The `neutral-*` scale and `white` are remapped to the warm palette in `index.css`, so the pages match the header and landing page. Keep using them rather than picking new colours.

## Testing

- Use Vitest and Testing Library.
- Test behavior the user sees, not implementation details.
- Add or update tests for the logic you change. Don't write tests for trivial markup.
- End-to-end tests (Playwright, `e2e/`) are for whole flows that only a real PDS can show, like saving and reading back; see `docs/e2e-tests.md`. Everything else is a unit test.

## Before finishing a task

- Run the linter, type check, and tests, and make sure they pass.
- Remove leftover `console.log`s, unused imports, and TODOs you added.