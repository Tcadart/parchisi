# Parchisi

Local hot-seat Parchisi for **2-4 human players** on one device. Vite + React + TypeScript. No AI, no networking.

## Development

**Prerequisites:** Node.js 22+ and npm. Optional: Docker Compose v2 and [Task](https://taskfile.dev/).

```bash
npm install
npm run dev
```

Open `http://localhost:5173` (Vite listens on all interfaces).

| Script | Purpose |
|--------|---------|
| `npm run dev` | Dev server (HMR) |
| `npm run build` | Typecheck + production build → `dist/` |
| `npm run lint` | Oxlint |
| `npm run preview` | Preview production build (port 4173) |

Vite in Docker (bind-mount + live reload):

```bash
task docker:dev
# or: docker compose -f docker-compose.dev.yml up --build
```

Full setup notes: **[docs/setup.md](./docs/setup.md)**.

## Deployment

Two ways to ship the static SPA:

| Path | What it does |
|------|----------------|
| **GitHub Pages** | Pushing a `v*` tag (e.g. via `script/release`) deploys the root site. Preview branches (default `dev`, set in `mise.toml` or the `PAGES_BRANCHES` variable) deploy to `/parchisi/<branch>/`. See [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) and [`script/build-pages`](./script/build-pages). |
| **Docker (self-host)** | Build locally and serve with nginx on port **8080**. |

```bash
task docker:up
# or: docker compose up --build -d
# → http://localhost:8080
```

Images are tagged `parchisi:local` (prod) and `parchisi:dev` (Vite). **They are not published to Docker Hub** (or any registry) yet - build from this repo.

Details: **[docs/deployment.md](./docs/deployment.md)** · Docker Compose/Task deep-dive: **[docs/docker.md](./docs/docker.md)**.

## Documentation

See **[docs/](./docs/)** for setup, deployment, architecture, and implementation notes.

Contributor / agent map (house rules, file pointers): **[AGENTS.md](./AGENTS.md)**.

Quick pointers:

- Rules / moves → `src/game/rules/`
- Nest exit / bonuses → `src/game/rules/regular.ts`
- Board numbering & safes → `src/game/boardLayout.ts` + `src/game/constants.ts`
- UI orchestration → `src/App.tsx`

## License

This program is free software under the [GNU General Public License v3](./LICENSE)
(or later).

**Sound exception:** files under [`public/sounds/`](./public/sounds/) come from
[Freesound](https://freesound.org); their original licenses are unknown and are
**not** covered by the GPL. See [`public/sounds/README.md`](./public/sounds/README.md).
