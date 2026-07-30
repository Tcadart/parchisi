import { pieceCenter, stackPlacement } from './pieceLayout'
import type { GameState } from './types'

export type PlayableArrowDir = 'left' | 'right' | 'up' | 'down'

type Xy = { x: number; y: number }

function centersForPlayable(
  state: GameState,
  playable: Iterable<number>,
  middleShrink: number,
): Map<number, Xy> {
  const playerIndex = state.currentPlayer
  const seat = state.seats[playerIndex]!
  const pieces = state.pieces
  const map = new Map<number, Xy>()
  for (const i of playable) {
    const stack = stackPlacement(pieces, state.seats, playerIndex, i)
    map.set(
      i,
      pieceCenter(
        pieces[playerIndex]![i]!,
        seat,
        i,
        middleShrink,
        stack.stackIndex,
        stack.stackCount,
      ),
    )
  }
  return map
}

/**
 * Sort playable piece indexes by on-screen reading order:
 * top → bottom, then left → right (SVG y, then x).
 */
export function sortPlayableVisual(
  state: GameState,
  playable: Iterable<number>,
  middleShrink = 0,
): number[] {
  const centers = centersForPlayable(state, playable, middleShrink)
  return [...centers.keys()].sort((a, b) => {
    const ca = centers.get(a)!
    const cb = centers.get(b)!
    if (ca.y !== cb.y) return ca.y - cb.y
    if (ca.x !== cb.x) return ca.x - cb.x
    return a - b
  })
}

/** First playable piece in visual reading order, or null. */
export function firstPlayableVisual(
  state: GameState,
  playable: Iterable<number>,
  middleShrink = 0,
): number | null {
  return sortPlayableVisual(state, playable, middleShrink)[0] ?? null
}

/**
 * Next playable in a screen direction (wraps). Prefer nearest along the axis,
 * then closest on the cross-axis - so Up/Down/Left/Right match what you see.
 */
export function nextPlayableInDirection(
  state: GameState,
  playable: Iterable<number>,
  current: number,
  dir: PlayableArrowDir,
  middleShrink = 0,
): number {
  const centers = centersForPlayable(state, playable, middleShrink)
  const indexes = [...centers.keys()]
  if (indexes.length === 0) return current
  if (indexes.length === 1) return indexes[0]!

  const from = centers.get(current) ?? centers.get(indexes[0]!)!
  const fromIndex = centers.has(current) ? current : indexes[0]!

  const axisPrimary = dir === 'left' || dir === 'right' ? 'x' : 'y'
  const goingPositive = dir === 'right' || dir === 'down'

  type Cand = { i: number; primary: number; cross: number }
  const ahead: Cand[] = []
  const wrap: Cand[] = []

  for (const i of indexes) {
    if (i === fromIndex) continue
    const c = centers.get(i)!
    const primaryDelta =
      axisPrimary === 'x' ? c.x - from.x : c.y - from.y
    const cross =
      axisPrimary === 'x' ? Math.abs(c.y - from.y) : Math.abs(c.x - from.x)
    const primary = goingPositive ? primaryDelta : -primaryDelta
    const cand = { i, primary, cross }
    if (primary > 1e-9) ahead.push(cand)
    else wrap.push(cand)
  }

  const pick = (list: Cand[]) => {
    list.sort((a, b) => a.primary - b.primary || a.cross - b.cross || a.i - b.i)
    return list[0]?.i
  }

  return pick(ahead) ?? pick(wrap) ?? fromIndex
}

/**
 * After applying `movedPieceIndex`, keep that piece selected when it remains
 * playable; otherwise the first playable in visual order.
 */
export function selectionAfterMove(
  nextState: GameState,
  nextPlayable: ReadonlySet<number>,
  movedPieceIndex: number,
  middleShrink = 0,
): number | null {
  if (nextPlayable.size === 0) return null
  if (nextPlayable.has(movedPieceIndex)) return movedPieceIndex
  return firstPlayableVisual(nextState, nextPlayable, middleShrink)
}
