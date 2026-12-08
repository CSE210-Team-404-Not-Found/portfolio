<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="client/public/brand/atfolio-lockup-dark.svg">
    <img src="client/public/brand/atfolio-lockup.svg" alt="ATFolio" width="320">
  </picture>
</p>

<p align="center">
  <a href="https://sonarcloud.io/summary/new_code?id=CSE210-Team-404-Not-Found_portfolio"><img src="https://img.shields.io/sonar/quality_gate/CSE210-Team-404-Not-Found_portfolio?server=https%3A%2F%2Fsonarcloud.io" alt="Quality gate"></a>
  <a href="https://sonarcloud.io/component_measures?id=CSE210-Team-404-Not-Found_portfolio&metric=coverage"><img src="https://img.shields.io/sonar/coverage/CSE210-Team-404-Not-Found_portfolio?server=https%3A%2F%2Fsonarcloud.io" alt="Coverage"></a>
  <a href="https://github.com/CSE210-Team-404-Not-Found/portfolio/releases"><img src="https://img.shields.io/github/package-json/v/CSE210-Team-404-Not-Found/portfolio?filename=client%2Fpackage.json&label=version" alt="Version"></a>
  <a href="https://at-folio.com"><img src="https://img.shields.io/website?url=https%3A%2F%2Fat-folio.com&label=at-folio.com" alt="Website status"></a>
</p>

A portfolio app built on the AT Protocol. Sign in with your Bluesky or other
atproto handle, publish projects to your own repo, and share your work at
https://at-folio.com.

- **You own your portfolio.** Projects are records in your own repo on your PDS, not in our database.
- **Portable.** Move to another PDS and your portfolio comes with you.
- **Open.** Records use a public lexicon, so anyone can read them or build on them.

## Built in the atproto ethos

ATFolio follows the [atproto ethos](https://atproto.com/articles/atproto-ethos):
the user, not the server, is at the center. Your data belongs to your identity,
not to our app.

- **No backend, no database.** The app is static files running in your browser.
  It signs in with atproto OAuth and writes only to your own PDS. There's no
  server of ours in between that holds, copies or edits your data.
- **Collaboration without an owner.** Each collaborator keeps their own copy of a
  project in their own PDS. Invites and syncing run in each person's browser, by
  reading the others' public records. Nobody writes to anyone else's PDS, and no
  one can add themselves to your project. If someone leaves or deletes their
  account, everyone else's copies keep working
  ([ADR-0008](docs/decisions/0008-collaboration-without-an-owner.md)).
- **Open, reusable data.** Profiles and projects are records under the
  `com.at-folio.*` lexicons, so other apps can read, reuse or build on them.


## Folder structure

```
portfolio/
├── client/                 the web app (React, TypeScript, Vite)
│   ├── src/
│   │   ├── pages/          one folder per route
│   │   ├── components/     site-wide shared UI components
│   │   ├── auth/           sign-in with atproto OAuth
│   │   ├── atproto/        talking to a PDS and the AppView
│   │   ├── profile/        profile data and hooks
│   │   ├── projects/       project data and hooks
│   │   ├── collaboration/  collaboration logic
│   │   └── query/          TanStack Query setup
│   ├── lexicons/           the app's record schemas
│   ├── e2e/                end-to-end tests (Playwright)
│   └── public/             static files and brand assets
├── docker/atproto/         image for the local atproto network
├── compose.yaml            starts the local network
├── docs/                   guides and decisions (ADRs in docs/decisions/)
└── .circleci/              CI and deploys
```

`client/README.md` describes each folder in `src/` in more detail.


## Architecture

There's no backend: the app runs in the browser, signs in with atproto OAuth, and
reads and writes records directly on each user's PDS.

![Architecture: the ATFolio app in the browser talks to the PLC directory, the user's PDS, other users' PDSes and the Bluesky AppView](docs/diagrams/architecture.svg#gh-light-mode-only)
![Architecture: the ATFolio app in the browser talks to the PLC directory, the user's PDS, other users' PDSes and the Bluesky AppView](docs/diagrams/architecture-dark.svg#gh-dark-mode-only)

## CI/CD

Every push runs lint, unit tests, the build and end-to-end tests on CircleCI.
`main` and pull requests are also analyzed by SonarQube Cloud, and release tags
deploy to Cloudflare Workers.

![CI/CD: GitHub triggers CircleCI, which sends code and coverage to SonarQube Cloud and deploys releases to Cloudflare](docs/diagrams/ci-cd.svg#gh-light-mode-only)
![CI/CD: GitHub triggers CircleCI, which sends code and coverage to SonarQube Cloud and deploys releases to Cloudflare](docs/diagrams/ci-cd-dark.svg#gh-dark-mode-only)

## Getting started: Local network with Docker

To develop without a real Bluesky account, run a local AT Protocol network
(PLC directory, PDS with test accounts, and AppView) in Docker.

```sh
docker compose up        # at the repository root; the first run builds the image
```

Then, in a second terminal:

```sh
cd client
npm run dev:docker       # http://127.0.0.1:5173, pointed at the local network
```

Sign in as `alice.test`, `bob.test` or `carla.test` with password `hunter2`.
Every start is a fresh network, so anything you create is gone after
`docker compose down`. More in [docs/local-network.md](docs/local-network.md).
