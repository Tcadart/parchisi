# Parcheesi — agent / contributor map

Local hot-seat Parcheesi SPA (Vite + React 19 + TypeScript). No backend, no AI opponents, no networking. 2–4 humans on one device.

## Commands

```bash
npm run dev      # Vite dev server
npm run build    # tsc -b && vite build
npm run lint     # oxlint
npm run preview  # preview production build
```

## Layout (where to change what)

| Area | Path | Responsibility |
|------|------|----------------|
| Turn / UI state | `src/App.tsx` | Phase wiring, piece click → move / die picker, start/new game |
| Rules & moves | `src/game/rules/` | Modular variants (`regular` now); legal moves, capture, doubles, win |
| Board numbers & safes | `src/game/constants.ts` | Track length, starts, exits, stars, colors, nest exit value |
| Board geometry | `src/game/boardLayout.ts` | 15×15 cross path coords, home corridors, nest positions |
| Types | `src/game/types.ts` | `GameState`, `PiecePos`, phases |
| Dice RNG | `src/game/dice.ts` | Two d6 + doubles helper |
| Board SVG/UI | `src/components/Board.tsx` | Render track/homes/pieces; clickable pieces |
| Dice UI | `src/components/DicePanel.tsx` | Roll, die display, die picker popup |
| Setup / win | `src/components/SetupScreen.tsx`, `WinScreen.tsx` | Player count; winner overlay |
| Styles | `src/index.css` | Global theme / layout |

Keep game logic in `src/game/*`. Components should stay presentational + event handlers.

## Settled house rules (do not “fix” unless asked)

- **Two dice** per roll; nest exit requires **5** (`NEST_EXIT_VALUE`).
- Main track **68** cells. Code is **0-based**; UI labels are **1–68**.
- Color starts (display): Yellow **5**, Blue **22**, Red **39**, Green **56**.
- Safe circles (display): **12, 17, 29, 34, 46, 51, 63, 68** (plus colored starts).
- Home corridors (7 cells) run down the middle of each arm into the center.
- Path is a **cross**; numbering 1–68 from yellow’s corner, clockwise around the board.
- Safe squares = colored starts + gray circles; no capture on safe.
- Two same-color pieces on a square = **blockade** (cannot pass/land).
- Doubles → extra turn; **3 consecutive doubles** → penalty (`MAX_CONSECUTIVE_DOUBLES`).
- Exact count to finish; all 4 pieces finished = win.
- Stacking: at most one own piece per home cell; capture sends opponent to yard.

## Efficiency (for humans prompting Cursor)

1. **@-mention files** — e.g. `@src/game/rules.ts` + expected vs actual.
2. **One task per chat** — new chat for unrelated bugs; don’t pile onto long threads.
3. **Scope the diff** — “don’t touch Board.tsx” when only rules change.
4. **Ask mode** for questions; **Agent** only when you want edits.
5. Prefer small requests you can review in one pass.

## Out of scope (unless explicitly requested)

AI players, multiplayer networking, persistence/accounts, React Compiler, rewriting off Vite.