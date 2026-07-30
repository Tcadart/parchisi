# Security

Parchisi is a **static, client-only** hot-seat SPA. There is no backend, no accounts, and no network multiplayer. Game state lives in the browser (session storage on the same device).

## Threat model

| In scope | Out of scope |
|----------|--------------|
| Serving static files safely | Server-side auth or APIs |
| Browser / dependency hygiene | Cross-user trust or cheating across machines |
| How you host and share the app | Formal security certification |

Typical surface: the built bundle, static assets, and any third-party resources the page loads (for example fonts from a CDN). There are no server secrets or cross-user data stores to compromise.

## What is (and isn’t) a concern

**Not a remote security issue:** editing session storage or using debug dice on your own device only affects local game fairness among people sharing that screen.

**Fine for sharing:** a **production** build — GitHub Pages or the production Docker/nginx image. See [Deployment](./deployment.md).

**Do not offer publicly:** the Vite development server (`npm run dev` / Docker-dev on port 5173). That stack is for local or trusted LAN development, not for internet-facing traffic.

| How you share | Guidance |
|---------------|----------|
| Friends / family via Pages or prod Docker | Appropriate |
| Public repo + GitHub Pages | Appropriate (keep deps updated; note third-party fonts) |
| Vite / Docker-dev on the open internet | Avoid — use production nginx only |

## Hygiene

- Keep npm dependencies updated; re-check after adding packages.
- The page may load fonts from an external CDN (visitor browsers contact that host). Self-host fonts if you need stricter privacy.
- Self-hosted nginx can add standard browser security headers over time; see [Docker](./docker.md) and [Deployment](./deployment.md).

## When to revisit

If the project gains networking, accounts, a backend, or third-party analytics, this document and the threat model need a fresh pass. Until then, treat Parchisi as a static board game you serve like any other static site.
