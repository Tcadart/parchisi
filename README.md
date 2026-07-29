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

## Project map

See **[AGENTS.md](./AGENTS.md)** for file layout, house rules, and how to prompt the coding agent efficiently.

Quick pointers:

- Rules / moves → `src/game/rules.ts`
- Board numbering & safes → `src/game/constants.ts`
- Path geometry → `src/game/boardLayout.ts`
- UI orchestration → `src/App.tsx`
