# Developer environment setup

## Prerequisites

- **Node.js 22+** (Docker images default to Node 22; any modern Node that runs Vite 8 is fine)
- **npm** (comes with Node)
- A browser for the SPA

Optional for container workflows: Docker Compose v2, and [Task](https://taskfile.dev/) (see [Docker](./docker.md)).

No database, Redis, or other services. Everything runs in the browser.

## Install

```bash
cd parcheesi
npm install
```

## Run locally

```bash
npm run dev
```

Vite listens on **all interfaces** (`0.0.0.0`), port **5173**, with `allowedHosts: true` so LAN / Tailscale hostnames work. Open:

- Local: `http://localhost:5173`
- Same machine / LAN: `http://<host>:5173`

### Via Docker / Task

| Goal | Command |
|------|---------|
| Prod nginx build | `docker compose up --build -d` or `task docker:up` → `:8080` |
| Vite in Docker | `task docker:dev` → `:5173` |

Details: [Docker](./docker.md).

## Scripts

| Command | What it does |
|---------|----------------|
| `npm run dev` | Vite dev server (HMR) |
| `npm run build` | `tsc -b` then Vite production build → `dist/` |
| `npm run lint` | [oxlint](https://oxc.rs/docs/guide/usage/linter) |
| `npm run preview` | Serve the production build (port **4173**, all interfaces) |

## Tooling notes

| Piece | Role |
|-------|------|
| Vite 8 | Bundler / dev server (`vite.config.ts`) |
| React 19 | UI |
| TypeScript ~6 | App + node configs via project references (`tsconfig.json` → `tsconfig.app.json`, `tsconfig.node.json`) |
| oxlint | Lint (`npm run lint`, `.oxlintrc.json`) |
| `@vitejs/plugin-react` | JSX / Fast Refresh |

There is no test runner in the repo yet. Typecheck happens as part of `npm run build`.

## Static assets

Files under `public/` are served as-is (copied into `dist/` on build):

- `public/rules.json` — player-facing rules copy (must stay aligned with the classic engine)
- `public/sounds/` — SFX used by `src/game/sounds.ts`
- `public/favicon.svg`, icons

`public/other-sounds/` holds unused alternate clips; the app only loads paths from `src/game/sounds.ts`.

## Optional: production build without Docker

```bash
npm run build
npm run preview
```

Preview verifies the built SPA. For nginx in a container, see [Docker](./docker.md).
