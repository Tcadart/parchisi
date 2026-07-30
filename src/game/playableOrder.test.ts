/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { regularRules } from './rules'
import type { GameState, PiecePos } from './types'
import {
  firstPlayableVisual,
  nextPlayableInDirection,
  selectionAfterMove,
  sortPlayableVisual,
} from './playableOrder'

const nest = (): PiecePos => ({ kind: 'nest' })

function padPieces(...placed: PiecePos[]): PiecePos[] {
  const out = placed.map((p) => ({ ...p }))
  while (out.length < 4) out.push(nest())
  return out
}

function fixture(
  pieces: PiecePos[][],
  overrides: Partial<GameState> = {},
): GameState {
  const base = regularRules.createInitialState(['se', 'nw'])
  return {
    ...base,
    pieces,
    phase: 'moving',
    ...overrides,
  }
}

describe('playableOrder', () => {
  it('sorts nest slots top-left → bottom-right', () => {
    // All nest: indices 0 TL, 1 TR, 2 BL, 3 BR
    const state = regularRules.createInitialState(['se', 'nw'])
    expect(sortPlayableVisual(state, [3, 1, 2, 0])).toEqual([0, 1, 2, 3])
    expect(firstPlayableVisual(state, [3, 2])).toBe(2)
  })

  it('ArrowRight/Left/Down/Up follow screen directions in the nest grid', () => {
    const state = regularRules.createInitialState(['se', 'nw'])
    const all = [0, 1, 2, 3]
    // 0 TL - right → TR, down → BL
    expect(nextPlayableInDirection(state, all, 0, 'right')).toBe(1)
    expect(nextPlayableInDirection(state, all, 0, 'down')).toBe(2)
    // 3 BR - left → BL, up → TR
    expect(nextPlayableInDirection(state, all, 3, 'left')).toBe(2)
    expect(nextPlayableInDirection(state, all, 3, 'up')).toBe(1)
    // Wrap: right from TR (1) → BR (3) still ahead on x? 3 has same x as 1.
    // primary for right from 1 to 3: x equal → not ahead; to 0 and 2 left.
    // Wrap picks leftmost: 0 or 2, closest y to 1 (top) → 0.
    expect(nextPlayableInDirection(state, all, 1, 'right')).toBe(0)
  })

  it('keeps the moved piece when it remains playable', () => {
    const state = regularRules.createInitialState(['se', 'nw'])
    expect(selectionAfterMove(state, new Set([0, 2, 3]), 2)).toBe(2)
    expect(selectionAfterMove(state, new Set([0, 3]), 2)).toBe(0)
    expect(selectionAfterMove(state, new Set(), 2)).toBeNull()
  })

  it('picks visual-left piece when index order disagrees', () => {
    // Piece 0 on right outer (index 16), piece 1 on left outer (index 50).
    const state = fixture([
      padPieces(
        { kind: 'track', index: 16 },
        { kind: 'track', index: 50 },
        nest(),
        nest(),
      ),
      padPieces(nest()),
    ])
    const playable = [0, 1]
    // Index order would be [0,1]; visual left-to-right is [1,0].
    expect(sortPlayableVisual(state, playable)[0]).toBe(1)
    expect(nextPlayableInDirection(state, playable, 0, 'left')).toBe(1)
    expect(nextPlayableInDirection(state, playable, 1, 'right')).toBe(0)
  })
})
