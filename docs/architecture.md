# Technical organisation

## High-level shape

```
parchisi/
├── public/                 # Static assets (rules JSON, sounds, favicon)
├── src/
│   ├── main.tsx            # React entry
│   ├── App.tsx             # Turn / phase wiring, session, clicks → moves
│   ├── index.css           # Global theme & layout
│   ├── components/         # Presentational UI + local interaction hooks
│   └── game/               # Pure(ish) game domain — keep logic here
│       ├── rules/          # Swappable rule packs
│       ├── types.ts        # GameState, PiecePos, LegalMove, phases
│       └── …               # Board geometry, dice, persist, sounds, …
├── docker/
│   └── nginx.conf          # SPA nginx for production image
├── docs/                   # This documentation (setup, deployment, …)
├── .github/workflows/      # GitHub Pages deploy
├── Dockerfile              # Multi-stage: deps → development | build → production
├── docker-compose.yml      # Prod nginx → parchisi:local (:8080)
├── docker-compose.dev.yml  # Vite-in-Docker → parchisi:dev (:5173)
├── Taskfile.yml            # docker:* shortcuts
├── AGENTS.md               # Contributor / agent map + house rules
├── mise.toml               # Node 22 + Task pins
└── vite.config.ts
```

**Rule of thumb:** game legality and state transitions live under `src/game/*`. React components render and fire events; `App.tsx` orchestrates phases, timers, and forced moves.

**Deploy:** static files only. Hosted via GitHub Pages, or locally via Docker/nginx (`parchisi:local` — not on Docker Hub yet). See [deployment.md](./deployment.md).

## Layers

### 1. Domain — `src/game/`

| Module | Responsibility |
|--------|----------------|
| `rules/` | Variants (`regular` today). Legal moves, capture, doubles, bonuses, win |
| `rules/regular.ts` | Nest exit (`NEST_EXIT_VALUE`), `CAPTURE_BONUS` / `FINISH_BONUS`, exits, penalties |
| `rules/types.ts` | `RuleSet` interface + `VariantId` |
| `rules/index.ts` | Registry (`RULES`, `getRules`, re-exports) |
| `types.ts` | `GameState`, `PiecePos`, `LegalMove`, `TurnPhase`, end conditions |
| `boardLayout.ts` | Track cells, starts, safes, nest coords, middle-shrink geometry |
| `constants.ts` | Colors, `TRACK_LENGTH` (68), grid geometry |
| `homeSeats.ts` | Corner seats `nw`/`ne`/`se`/`sw` and color permutations |
| `pieceLayout.ts` | Seat selection for player count, stack offsets, hit radii |
| `dice.ts` | Two d6 + doubles helper |
| `boardSettings.ts` | Case numbers, color combo, animation speed, debug / sound / easy-roll |
| `sessionPersist.ts` | `localStorage` load/save + validation |
| `sounds.ts` | Web Audio buffers for SFX |
| `rulesDocs.ts` | Loads / selects copy from `public/rules.json` |
| `keyboardFocus.ts` | Blur board / dice / toolbar focus on pointer exit |
| `useKeyboardAssist.ts` | Keyboard-assist mode, focus tokens, stable window listeners |

### 2. Orchestration — `src/App.tsx`

- Bootstraps from persisted session (if any)
- Calls `getRules('regular')` for `rollDice` / `listLegalMoves` / `applyMove`
- Handles roll animation, forced blockade break, mandatory nest exit, doubles-penalty flash → `applyDoublesPenalty`
- Piece click → die picker when multiple spends; sole playable piece auto-select
- Wires settings, setup, win overlay, debug dice, toolbar
- Delegates keyboard-assist enablement / realm / focus tokens to `useKeyboardAssist` (see [keyboard-assist.md](./keyboard-assist.md))

### 3. Presentation — `src/components/`

| Component | Role |
|-----------|------|
| `Board.tsx` | Interactive SVG board, pieces, clicks |
| `StaticBoard.tsx` | Non-interactive board (setup / chrome) |
| `PlayerDice.tsx` | Roll control, faces, doubles streak & bonus badges |
| `SetupScreen.tsx` / `WinScreen.tsx` | Start flow; finish overlay |
| `SettingsBox.tsx` / `ToolbarMenu.tsx` / `RulesInfo.tsx` | Settings, menu, rules modal |
| `KeyboardAssistHints.tsx` | On-screen key cheat sheet (assist on only) |
| `usePieceMotion.ts` | Animated piece paths |
| `FinishFireworks.tsx` / `CaptureBurst.tsx` | FX |
| `DebugDicePicker.tsx` / `ClusterStateDebugMenu.tsx` | Debug aids (when enabled) |

Components should stay thin: props in, events out. Prefer changing `src/game/rules/` for rule bugs.

## Data flow (one turn)

```mermaid
flowchart LR
  Roll[Player rolls] --> Engine["rules.rollDice"]
  Engine --> Moving[phase: moving]
  Moving --> Forced{Forced break / nest exit?}
  Forced -->|yes| Auto[App auto-applies move]
  Forced -->|no| Click[Piece / die pick]
  Click --> Apply["rules.applyMove"]
  Auto --> Apply
  Apply --> More{remainingDice + legal?}
  More -->|yes| Moving
  More -->|no / doubles| Next[Next roll or next seat]
```

State is a single `GameState` object (plus UI-only flags in `App`). Moves are pure transitions: `(state, LegalMove) → GameState`.

## Variants

`RuleSet` is the plug-in surface:

- `createInitialState`
- `rollDice`
- `listLegalMoves`
- `applyMove`
- `hasWon`

Register new packs in `src/game/rules/index.ts` and extend `VariantId`. UI should keep talking to `getRules(id)`, not to `regular.ts` internals (except shared constants / forced-move helpers App already uses).

**Ids differ by layer:** the engine variant is `regular` (`VariantId`). Player-facing copy in `public/rules.json` uses `classic` (must match `regular`) and `spanish` (documentation only today — the engine does not implement spanish share-safe rules).

## Out of scope

Unless explicitly requested: AI players, networked multiplayer, accounts / server persistence, React Compiler, leaving Vite.
