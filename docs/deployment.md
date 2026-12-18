# Deployment

Parchisi is a static SPA (no backend). Ship it either via **GitHub Pages** or a **local / self-hosted Docker** nginx image.

## Registry status

Docker images are built from this repo only. Tags:

| Tag | Compose file | Role |
|-----|--------------|------|
| `parchisi:local` | `docker-compose.yml` | Production nginx |
| `parchisi:dev` | `docker-compose.dev.yml` | Vite development |

**Not published to Docker Hub** (or GHCR) yet. There is no `docker pull` image - clone and build:

```bash
docker compose up --build -d
# or: task docker:up
```

## GitHub Pages (hosted)

Workflow: [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml). Builder: [`script/build-pages`](../script/build-pages).

One workflow run publishes one Pages artifact containing every site:

| URL | Source |
|-----|--------|
| `https://mrjk.github.io/parchisi/` | latest `v*` tag (the release) |
| `https://mrjk.github.io/parchisi/<branch>/` | each branch in the preview list, at its current head |

Branch folders are lowercased, `/` becomes `-`, and other characters are dropped (`feature/x` → `feature-x/`).

| Trigger | Effect |
|---------|--------|
| Push of a `v*` tag | Deploys (root moves to that release, previews rebuilt at their heads) |
| Push to a preview branch | Deploys (that branch's folder updates; root stays on the latest tag) |
| Push to `main` or any other branch | Nothing deploys |
| `workflow_dispatch` | Deploys on demand |

So the root only changes on a release, and `main` commits don't reach the site until they are tagged. `script/release` pushes the tag, which deploys.

Pipeline:

1. Checkout (full history, tags) + [mise](https://mise.jdx.dev/) (Node 22)
2. Gate: continue for tags, manual runs, and preview branches only
3. `npm ci`, `npm test` on the pushed commit (a failing test blocks the deploy)
4. `script/build-pages`: builds the latest `v*` tag at `/parchisi/`, then each preview branch from `origin/<branch>` at `/parchisi/<slug>/`
5. Upload `site/` and deploy with GitHub Pages

A failing release build fails the run and leaves the previous site live. A failing preview only emits a warning and is left out. Without any `v*` tag the build fails, since there is no release to serve at the root.

### Choosing preview branches

- **Default:** `PAGES_BRANCHES` in [`mise.toml`](../mise.toml) (currently `dev`). Committing a change here is the project-wide default.
- **Override without a commit:** GitHub → Settings → Secrets and variables → Actions → **Variables** → `PAGES_BRANCHES`, a comma-separated list such as `dev,feature/menu`. A non-empty value replaces the default.
- List what would deploy: `mise exec -- ./script/build-pages --list`. Preview the plan: `--dry`.

To test a PR: add its head branch to `PAGES_BRANCHES`, then push any commit to that branch or run the workflow manually. Previews are built from `origin/<branch>`, so the branch must be pushed. Fork PRs are not covered.

The branch list only affects the next deploy. Removing a branch from the list means its folder disappears on the next run. Each run rebuilds every site, so the list is the only state.

### One-time setup

Pages source must be **GitHub Actions** (Settings → Pages → Build and deployment → Source). It was already set this way. Nothing needs to change for this layout.

## Docker (self-host / local)

Multi-stage image: Node build → **nginx:1.27-alpine** serves `dist/` at container port **80**. Host default: **8080**.

```bash
task docker:up
# or: docker compose up --build -d
# → http://localhost:8080
```

Useful overrides:

```bash
APP_PORT=3000 NODE_VERSION=22 docker compose up --build -d
```

| Concern | Docker | GitHub Pages |
|---------|--------|--------------|
| Base URL | `/` (root) | `/parchisi/` via `VITE_BASE` |
| Server | nginx in container | GitHub Pages |
| Image registry | Local build only | N/A |

Compose/Task commands, Dockerfile stages, and env vars: **[docker.md](./docker.md)**.

## Production build without Docker

```bash
npm run build
npm run preview   # http://localhost:4173
```

Or point any static host / nginx at `dist/`. For the container nginx config used in Docker, see [`docker/nginx.conf`](../docker/nginx.conf) (SPA `try_files` + short cache for assets).
