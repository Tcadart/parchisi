# Implementation details

Indexing convention: **code is 0-based** on the track; **UI labels are 1–68**. Prefer [`AGENTS.md`](../AGENTS.md) for the settled house-rules checklist; this page describes how that maps onto code.

For day-to-day tooling and shipping, see [setup.md](./setup.md) and [deployment.md](./deployment.md).

## Core types

Defined in `src/game/types.ts`:

- **`PiecePos`** — `nest` | `track` `{ index }` | `home` `{ index }` | `finished`
- **`GameState`** — seats, `pieces[player][piece]`, `currentPlayer`, `remainingDice`, `lastRoll`, `consecutiveDoubles`, `phase` (`rolling` | `moving` | `won`), winner / `finishOrder`, `endCondition`, `blockadeBreakFrozenPieceIndices`
- **`LegalMove`** — piece + spend `value` + `dieIndices` into `remainingDice` + destination + optional capture

Bonuses (`+10` / `+20`) are pushed into `remainingDice` like dice faces and must be spent before normal dice when legal; unplayable bonuses are discarded by the engine.

## Regular rules engine (`src/game/rules/regular.ts`)

Constants of note:

| Symbol | Meaning |
|--------|---------|
| `NEST_EXIT_VALUE` | `5` — leave nest on one die, or both dice summing to 5 |
| `CAPTURE_BONUS` | `20` |
| `FINISH_BONUS` | `10` |
| `HOME_LENGTH` | `7` home-corridor cells |
| `MAX_CONSECUTIVE_DOUBLES` | `3` → penalty |
| `EXIT_SQUARES` | Per-seat display number where the home corridor begins |
| `PIECES_PER_PLAYER` | `4` |

### Nest exit

- Usable nest exit is **mandatory** when a nest piece can enter and the start is not own-blockaded.
- Otherwise a `5` may move a piece already on the board.
- Sum-to-5 nest exit spends **both** dice (`dieIndices` length 2).

Helpers used by App:

- `forcedNestExitMove(state)`
- `forcedBlockadeBreakMove(state)` / `hasForcedBlockadeBreak`
- `isDoublesPenaltyPending` / `applyDoublesPenalty`

### Blockades & doubles

- Two same-color pieces on a **track** square form a blockade (cannot pass/land). Home corridor: own pieces may share/pass (no home blockades).
- Doubles → extra turn. With an own blockade, each die must break if possible (outranks nest exit; waived if unplayable).
- Single blockade → auto-move one piece; partners left on that square are **frozen** for the rest of the moving phase (`blockadeBreakFrozenPieceIndices`).
- Third consecutive doubles: App flashes the streak badge, then `applyDoublesPenalty` sends the most advanced **main-track** piece to nest (home corridor exempt) and ends the turn.

### Capture & finish

- Safe = colored starts + gray safe circles; no capture on safe **except** nest exit onto your start may capture a single opponent there.
- Capture → opponent to nest + `CAPTURE_BONUS`. Exact finish → `FINISH_BONUS`.
- Win: all four pieces `finished`. `endCondition`: `firstWins` vs `untilOneLeft` (placings).

### Path helpers

`pathCells(...)` walks the route for animation / legality. Starts and safes come from `boardLayout.ts` (`START_SQUARES`, `SAFE_SQUARES`).

## Board geometry

- Cross board: `GRID = ARM_LENGTH * 2 + CENTER_SIZE` (classic 19).
- `TRACK_CELLS` maps display 1–68 → grid `{ col, row }` (built in `boardLayout.ts`).
- **Seats** (`HomeSeat`) are corners; **paint colors** are a separate permutation (`homeSeats.ts` / settings `homeColorCombo`).
- **Starts are seat-keyed**, not color-keyed: `START_SQUARES` is `se: 5`, `ne: 22`, `nw: 39`, `sw: 56`. The familiar “Yellow 5 / Blue 22 / Red 39 / Green 56” labels only hold for the **default** color combo; rotating `homeColorCombo` recolors seats without moving start cells.
- `middleShrink` setting adjusts center vs arm case size; piece stacking / hit targets in `pieceLayout.ts`.

## App turn wiring (`src/App.tsx`)

Notable UI-only behaviour on top of the engine:

1. Roll animation delay, then unplayable-roll pause before advancing.
2. After entering `moving`, auto-apply forced blockade break (after SFX delay) or forced nest exit.
3. Doubles penalty: detect `isDoublesPenaltyPending`, flash badge, then nest return animation + `applyDoublesPenalty`.
4. Die picker when one piece has multiple distinct spends; collapse duplicate moves that only differ by die index (doubles).
5. Doubles streak badges live in `PlayerDice.tsx` (green / orange / red ×N); bonus badges +10 blue / +20 green.

## Session persistence

`src/game/sessionPersist.ts`:

- Key: `parchisi.session.v1` (`SESSION_VERSION = 1`); loads legacy `parcheesi.session.v1` once and migrates
- Stores settings, player count, end-condition preference, `GameState | null`, per-player last rolls
- Load path validates shapes (seats, piece positions, dice, phases); invalid data is dropped

Restored games resume the same phase; App re-runs forced-move effects when appropriate.

## Player-facing rules copy

`public/rules.json` drives the in-app rules UI (`rulesDocs.ts` / `RulesInfo.tsx`). The **classic** variant text must match engine behaviour for the `regular` rule pack. The **spanish** entry is copy-only until a matching `RuleSet` exists.

## Sounds

`src/game/sounds.ts` loads buffers from `/sounds/...` under `public/sounds/`. `setSoundEnabled` tracks board settings. AudioContext is unlocked on user gesture so delayed SFX still play.

## Settings surface

`BoardSettings` (`boardSettings.ts`): case number mode/shift, home color combo, middle shrink, animation speed, debug mode (manual dice), sound, easy-roll (tap board to roll).

Debug components only matter when `debugMode` is on.
