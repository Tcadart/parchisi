# Keyboard assist

Optional keyboard chrome for the local hot-seat UI. Pointer play stays primary; assist turns on with the keyboard and off on pointer down.

## Behaviour

| Input | Effect |
|-------|--------|
| **Tab** (assist off) | Enable assist, focus game realm (roll control or first playable piece) |
| **Any other key** (assist off) | Enable assist and focus game once (same as Tab’s focus path) |
| **M** (assist on) | Toggle realm: game ↔ toolbar menu |
| **Pointer down** | Disable assist, blur play chrome focus |
| Piece arrows / Enter | Handled on the focused piece (`Board`) |
| Escape | Clear picker / selection (`Board`); close menu / dialogs locally |

Hints strip ([`KeyboardAssistHints.tsx`](../src/components/KeyboardAssistHints.tsx)) mounts only while assist is on; pressed-key feedback is local state.

## Performance contract (keep the app light)

Orchestration lives in [`useKeyboardAssist`](../src/game/useKeyboardAssist.ts) (wired from `App`):

1. **Stable window listeners** — `keydown` / `pointerdown` attach once for the hook lifetime. Game / modal / phase values are read from refs so rolls and moves do **not** tear down and rebind listeners.
2. **No focus-token spam** — `rollFocusToken` / `pieceFocusToken` / `menuFocusToken` bump only when:
   - assist is newly enabled,
   - realm switches via **M**, or
   - the player must roll while assist is already on (`needsDiceRoll` effect).
   While assist is already on in the game realm, further keys must **not** bump tokens (piece/dice handlers own navigation).
3. **Ignore `event.repeat`** for assist-enable and token bumps so holding a key does not queue React work.
4. **Board** — with a single playable piece, arrow keys must not remount / nudge the selection ring.

Do **not** add a memo/`useCallback` campaign around Board for this; fix the token and listener hot paths instead.

## Files

| File | Role |
|------|------|
| `src/game/useKeyboardAssist.ts` | Assist state, focus tokens, window listeners |
| `src/game/keyboardFocus.ts` | Blur play chrome on pointer exit |
| `src/components/KeyboardAssistHints.tsx` | On-screen cheat sheet |
| `src/components/Board.tsx` | Piece roving tabindex, Escape, die picker keys |
| `src/components/PlayerDice.tsx` | Roll row focus via `rollFocusToken` |
| `src/components/ToolbarMenu.tsx` | Menu focus via `menuFocusToken` |
