# Parcheesi

Local hot-seat Parcheesi for **2–4 human players** on one device. Vite + React + TypeScript. No AI, no networking.

## Run

```bash
npm install
npm run dev
```

| Script | Purpose |
|--------|---------|
| `npm run dev` | Dev server |
| `npm run build` | Typecheck + production build |
| `npm run lint` | Oxlint |
| `npm run preview` | Preview build |

## Documentation

See **[docs/](./docs/)** for developer setup, architecture, implementation notes, and [Docker / Task](./docs/docker.md) (`task docker:up`, `task docker:dev`).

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
