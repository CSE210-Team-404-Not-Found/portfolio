# End-to-end tests

What the Playwright tests in `client/e2e/` check, how to run them, and how to
write one. The local network they run against is described in
[local-network.md](local-network.md).

## What they are for

The unit tests (`client/src/**/*.test.tsx`, Vitest) fake the network. The
end-to-end tests don't: a real Chromium drives the real client against a real
PDS, PLC directory and AppView, started fresh from `compose.yaml` for every
run. They exist for what only that can show: that sign-in's redirects through
the PDS work, that the records and files the client writes come back the way
it reads them, and that two accounts' copies of a project find each other.
They take minutes rather than seconds, so there are few of them, and each
follows one whole flow the way a person would.

## What they cover

| File | Flow | Why it earns its place |
|---|---|---|
| `sign-in.test.ts` | Sign in as a seeded account through the PDS's pages and sign out; a denied consent | The OAuth redirects, against a real authorization server |
| `projects.test.ts` | Make a project with a thumbnail and an image in the description, open it, find it on the profile; change it, reload, delete it; the not-found pages | Records and blobs written to a PDS and read back, including the media URLs that saving rewrites |
| `profile.test.ts` | Edit the portfolio profile with a link and an email, then see it signed out | The profile record, and that visitors read it without a session |
| `collaboration.test.ts` | Carla invites Alice; Alice accepts in a second browser, which copies the project to her PDS; both pages credit the other; Alice edits; Carla is told, reviews the diff and takes the change | Two accounts and two repositories: the invite link, copying, edit counts and review, the feature with the most moving parts |
| `collaboration-invites.test.ts` | Bob opens an invite meant for Alice; Alice declines, then accepts, then opens the link again | Only the listed person can join (#5), declining writes nothing, and a second visit finds the existing copy |
| `collaboration-conflicts.test.ts` | Carla and Alice both change the project before syncing; one test takes theirs, one keeps mine | The edit counts' "you both made changes", and that either way out reaches the other person as a normal update |
| `collaboration-media.test.ts` | Carla's project has a thumbnail and a description image; Alice joins and later takes a text change | The files are re-uploaded to the joiner's repo. All accounts share one PDS, so it checks whose repo each image is read from |
| `collaboration-group.test.ts` | Three or four people: who the invite offers and unticking them; two collaborators' changes at once; removing someone | What only appears past two people: the offered list, a conflict caused by taking one person's change, credit ending both ways |
| `collaboration-five.test.ts` | Alice invites Bob, Carla, Dan and Eve, who join in turn; each of the five changes the summary, and it reaches the other four | A whole group on one project, with changes passing through the person everyone is joined with |
| `collaboration-group-link.test.ts` | Alice makes a group link for Bob, Carla, Dan and Eve, who join in turn and open the project again; Eve's change reaches the others. Also: Carla unticks Bob when joining; two people accept at the same time; Bob removes Carla while the group is open; Alice deletes her copy after everyone joins | Earlier joiners adding later ones on their own, so everyone is joined with everyone; unticking and removing hold; nobody depends on whoever made the link |
| `network.test.ts` | The PDS and the AppView answer directly | Tells a broken network apart from a broken client |

## Running them

Needs Docker running and, once, `npx playwright install chromium` in `client/`.
After changing `docker/atproto/` (the accounts, say), rebuild the network
image with `docker compose build`: the tests use the image that's there.

```sh
cd client
npm run test:e2e                    # everything, headless
npx playwright test projects        # one file
npx playwright test --headed        # watch the browser
npx playwright test --ui            # Playwright's UI, with time travel
```

Nothing has to be stopped first. `e2e/network.ts` picks free ports, starts
the network from `compose.yaml` on them with Testcontainers and waits until
the accounts are seeded, then starts the client the way `npm run dev:docker`
does, on a free port of its own and pointed at that network. A
`docker compose up` and a dev server on 5173 keep running beside them. The
tests take the addresses from the environment, and the teardown removes the
network and stops the client. The client is served on 127.0.0.1 rather than
localhost because the loopback OAuth client only works there.

`npx playwright test …` skips the `npm run lex:build` that `npm run test:e2e`
runs first; run it once if `src/lexicons/` is missing.

A failed test leaves a trace in `client/test-results/`;
`npx playwright show-trace <file>` opens it. CircleCI stores the same folder
as a job artifact.

## Writing one

- **Follow one whole flow** and assert what the person would see: headings,
  text and buttons by their accessible names, with `getByRole` and
  `getByLabel`, as in the unit tests.
- **Import `test` and `expect` from `./coverage.ts`**, not from
  `@playwright/test`. The fixture there saves the browser's line counts.
- **Don't depend on what another test wrote.** Playwright runs files at the
  same time against the one network. Alice makes projects and Bob edits the
  profile record, so those two tests don't share what they change. The
  collaboration tests use all five accounts (`e2e/steps.ts`), but each makes
  its own project, and a project's collaborators and edit counts live in its
  own records, so they don't see each other's work. Titles get a timestamp
  (`uniqueTitle`), because a network that is kept running keeps every project.
- **Collaboration steps are in `e2e/collaboration-steps.ts`**: a browser per
  person (`openAs`, which keeps coverage like the main page does), inviting,
  accepting, editing and taking changes.
- **Sign in through the real pages** with `signIn(page, handle)`. Sessions
  live in the browser's IndexedDB, so they can't be saved and reused between
  tests the way cookies can; each test signs in, which takes a few seconds.
- **Mark a long flow `test.slow()`**, which triples the 30 second timeout.
- **Check what a fake can't show**: reload a page to prove a save reached the
  PDS, sign out to prove a visitor can read it.

## Coverage

The dev server instruments `src/` when `VITE_COVERAGE` is set, which
`playwright.config.ts` does. `e2e/coverage.ts` saves the counts before every
navigation away (sign-in leaves for the PDS) and at the end of each test, and
`e2e/coverage-report.ts` merges them into `client/coverage-e2e/lcov.info`.
`sonar-project.properties` lists that file next to the unit tests' coverage,
so lines only the end-to-end tests reach count towards the quality gate's 80%
on new code.

## On CircleCI

The `e2e` job runs on `main` and on pull requests, on a machine executor
because the network and the browser need Docker and a display stack. It
caches the network image by the checksum of its Dockerfile and start
script, and Playwright's browser by the lockfile's, runs `npm run test:e2e`, and hands
`coverage-e2e/lcov.info` to the `analyze` job, which adds the unit tests'
coverage and runs the Sonar scan. A failing end-to-end test blocks the
analysis too.
