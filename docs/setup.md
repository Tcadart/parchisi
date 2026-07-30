# Developer environment setup

Day-to-day **development** for the Parchisi SPA. For shipping (Pages, Docker/nginx), see **[deployment.md](./deployment.md)**.

## Prerequisites

- **Node.js 22+** ([mise](https://mise.jdx.dev/) pins `node = "22"` in `mise.toml`; any modern Node that runs Vite 8 is fine)
- **npm** (comes with Node)
- A browser for the SPA

Optional for container workflows: Docker Compose v2, and [Task](https://taskfile.dev/) (see [Docker](./docker.md)).

No database, Redis, or other services. Everything runs in the browser.

## Install

```bash
cd parchisi
npm install
```

Keep `package-lock.json` committed - Docker builds use `npm ci`.

## Run locally (primary)

```bash
npm run dev
```

Vite listens on **all interfaces** (`0.0.0.0`), port **5173**, with `allowedHosts: true` so LAN / Tailscale hostnames work. Open:

- Local: `http://localhost:5173`
- Same machine / LAN: `http://<host>:5173`

## Scripts

| Command | What it does |
|---------|----------------|
| `npm run dev` | Vite dev server (HMR) |
| `npm run build` / `task build` | `tsc -b` then Vite production build → `dist/` |
| `npm run lint` / `task lint` | [oxlint](https://oxc.rs/docs/guide/usage/linter) |
| `npm test` / `task test` | [Vitest](https://vitest.dev/) (rules unit + App/Board smokes) |
| `npm run preview` | Serve the production build (port **4173**, all interfaces) |
| `task ci` | Lint + test + build (same checks as the Pages workflow, locally) |

## Development via Docker / Task

Use this when you prefer not to install Node on the host, or to match the container Node version.

| Goal | Command |
|------|---------|
| Vite in Docker (foreground) | `task docker:dev` or `docker compose -f docker-compose.dev.yml up --build` → `:5173` |
| Vite in Docker (detached) | `task docker:dev:d` |
| Shell in running dev container | `task docker:dev:shell` |

Source is bind-mounted; `node_modules` lives in an anonymous volume. `CHOKIDAR_USEPOLLING=true` by default for reliable HMR on some Docker Desktop / remote FS setups.

Production nginx in Docker is a **deployment** concern - see [deployment.md](./deployment.md) and [docker.md](./docker.md) (`task docker:up` → `:8080`).

## Tooling notes

| Piece | Role |
|-------|------|
| Vite 8 | Bundler / dev server (`vite.config.ts`) |
| React 19 | UI |
| TypeScript ~6 | App + node configs via project references (`tsconfig.json` → `tsconfig.app.json`, `tsconfig.node.json`) |
| oxlint | Lint (`npm run lint` / `task lint`, `.oxlintrc.json`) |
| Vitest | Tests (`npm test` / `task test`; `task ci` = lint + test + build) |
| `@vitejs/plugin-react` | JSX / Fast Refresh |
| mise | Optional toolchain pin (`mise.toml`: Node 22, Task) |

Typecheck happens as part of `npm run build` / `task build`.

## Static assets

Files under `public/` are served as-is (copied into `dist/` on build):

- `public/rules.json` - player-facing rules copy (must stay aligned with the classic engine)
- `public/sounds/` - SFX used by `src/game/sounds.ts`
- `public/favicon.svg`, icons

`public/other-sounds/` holds unused alternate clips; the app only loads paths from `src/game/sounds.ts`.

## Local production preview

```bash
npm run build
npm run preview
```

Preview verifies the built SPA on port **4173**. For nginx in a container or GitHub Pages, see [deployment.md](./deployment.md).
