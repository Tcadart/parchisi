# Deployment

Parchisi is a static SPA (no backend). Ship it either via **GitHub Pages** or a **local / self-hosted Docker** nginx image.

## Registry status

Docker images are built from this repo only. Tags:

| Tag | Compose file | Role |
|-----|--------------|------|
| `parchisi:local` | `docker-compose.yml` | Production nginx |
| `parchisi:dev` | `docker-compose.dev.yml` | Vite development |

**Not published to Docker Hub** (or GHCR) yet. There is no `docker pull` image — clone and build:

```bash
docker compose up --build -d
# or: task docker:up
```

## GitHub Pages (hosted)

Workflow: [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml).

| Trigger | Effect |
|---------|--------|
| Push tag `v*` | Build + deploy |
| `workflow_dispatch` | Manual run (pick branch or tag) |

Pipeline:

1. Checkout + [mise](https://mise.jdx.dev/) (Node 22)
2. `npm install`
3. `npm run build` with `VITE_BASE=/<repository-name>/` (for this repo: `/parchisi/`)
4. Upload `dist/` and deploy with GitHub Pages

The app is served under the repo base path (not `/`). Enable Pages in the repo settings if it is not already on.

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
