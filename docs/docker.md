# Docker local deployment

Serve the production static build (or Vite in Docker for development) via Compose. No backend container — static SPA only.

## Prerequisites

- Docker + Docker Compose v2
- Optional: [Task](https://taskfile.dev/) for shortcuts in [`Taskfile.yml`](../Taskfile.yml)

## Files

| File | Role |
|------|------|
| [`Dockerfile`](../Dockerfile) | Multi-stage: `deps` → `development` \| `build` → `production` (nginx) |
| [`docker-compose.yml`](../docker-compose.yml) | Production image on port `${APP_PORT:-8080}` |
| [`docker-compose.dev.yml`](../docker-compose.dev.yml) | Vite + bind mount on `${DEV_PORT:-5173}` |
| [`docker/nginx.conf`](../docker/nginx.conf) | SPA `try_files` + short cache for static assets |
| [`.dockerignore`](../.dockerignore) | Excludes `node_modules`, `dist`, `.git`, markdown, etc. |

Build arg / env: `NODE_VERSION` (default **22**), matching [setup](./setup.md).

## Production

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

Image target: `production` — `npm run build`, then nginx serves `/usr/share/nginx/html` (`dist/`).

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

- Source bind-mounted; anonymous volume for `node_modules`
- `CHOKIDAR_USEPOLLING=true` by default for reliable HMR on some Docker Desktop / remote FS setups
- Shell in the running container: `task docker:dev:shell`

## Rebuild without cache

```bash
task docker:rebuild
```

## Still open / caveats

- Prefer a committed `package-lock.json` so the image uses `npm ci` (Dockerfile falls back to `npm install` if the lockfile is missing).
- Google Fonts in `index.html` need outbound network from the browser (not from the container).
- Dev compose watches the whole tree; keep secrets out of the bind mount (none are required today).
