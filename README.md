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
