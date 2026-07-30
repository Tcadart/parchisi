# Docker (Compose / Task)

Build and run the static SPA in containers. No backend — nginx (production) or Vite (development) only.

Images are **local tags only** (`parchisi:local`, `parchisi:dev`). They are **not on Docker Hub** yet; see [deployment.md](./deployment.md) for the full shipping picture (Pages + self-host).

## Prerequisites

- Docker + Docker Compose v2
- Optional: [Task](https://taskfile.dev/) for shortcuts in [`Taskfile.yml`](../Taskfile.yml)
- Committed `package-lock.json` (Dockerfile runs `npm ci`)

## Files

| File | Role |
|------|------|
| [`Dockerfile`](../Dockerfile) | Multi-stage: `deps` → `development` \| `build` → `production` (nginx) |
| [`docker-compose.yml`](../docker-compose.yml) | Production image on port `${APP_PORT:-8080}` → tag `parchisi:local` |
| [`docker-compose.dev.yml`](../docker-compose.dev.yml) | Vite + bind mount on `${DEV_PORT:-5173}` → tag `parchisi:dev` |
| [`docker/nginx.conf`](../docker/nginx.conf) | SPA `try_files` + short cache for static assets |
| [`.dockerignore`](../.dockerignore) | Excludes `node_modules`, `dist`, `.git`, markdown, etc. |

Build args: `NODE_VERSION` (default **22**), `NPM_DNS` (default **8.8.8.8**, used only during `npm ci` when Docker’s embedded DNS is unreliable). Matching Node pin: [setup](./setup.md) / `mise.toml`.

## Production (nginx)

```bash
docker compose up --build -d
# http://localhost:8080
```

Or with Task:

```bash
task docker:up          # build + run detached
task docker:logs        # tail logs
task docker:down        # stop prod and dev
```

Image target: `production` — `npm run build`, then nginx serves `/usr/share/nginx/html` (`dist/`) at container port **80**. Base path is `/` (unlike GitHub Pages).

Override port / Node:

```bash
APP_PORT=3000 NODE_VERSION=22 docker compose up --build -d
```

## Development (Vite in Docker)

```bash
docker compose -f docker-compose.dev.yml up --build
# http://localhost:5173
```

Or: `task docker:dev` (foreground) / `task docker:dev:d` (detached).

- Source bind-mounted; named volume for `node_modules`
- `CHOKIDAR_USEPOLLING=true` by default for reliable HMR on some Docker Desktop / remote FS setups
- Shell in the running container: `task docker:dev:shell`

Day-to-day npm-on-host workflow: [setup.md](./setup.md).

## Rebuild without cache

```bash
task docker:rebuild
```

## Caveats

- `package-lock.json` is required; the Dockerfile always runs `npm ci` (no `npm install` fallback).
- Google Fonts in `index.html` need outbound network from the **browser**, not from the container.
- Dev compose watches the whole tree; keep secrets out of the bind mount (none are required today).
- No registry publish step — do not expect `docker pull` from Docker Hub until images are published.
