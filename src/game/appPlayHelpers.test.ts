/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { soleUniqueLegalMove, uniqueMoves } from './appPlayHelpers'
import { START_SQUARES } from './boardLayout'
import type { GameState, LegalMove, PiecePos } from './types'
import { regularRules } from './rules/regular'

const { createInitialState } = regularRules

const nest = (): PiecePos => ({ kind: 'nest' })

function padPieces(...placed: PiecePos[]): PiecePos[] {
  const out = placed.map((p) => ({ ...p }))
  while (out.length < 4) out.push(nest())
  return out
}

function track(display: number): PiecePos {
  return { kind: 'track', index: display - 1 }
}

function fixture(
  pieces: PiecePos[][],
  overrides: Partial<GameState> = {},
): GameState {
  const base = createInitialState(['se', 'nw'])
  return {
    ...base,
    pieces,
    phase: 'moving',
    ...overrides,
  }
}

function trackMove(
  pieceIndex: number,
  value: number,
  index: number,
  dieIndex: number,
): LegalMove {
  return {
    playerIndex: 0,
    pieceIndex,
    dieIndices: [dieIndex],
    value,
    to: { kind: 'track', index },
    captures: null,
  }
}

describe('appPlayHelpers uniqueMoves', () => {
  it('collapses doubles that only differ by die index', () => {
    const moves = uniqueMoves([
      trackMove(0, 4, 10, 0),
      trackMove(0, 4, 10, 1),
    ])
    expect(moves).toHaveLength(1)
    expect(moves[0]?.dieIndices).toEqual([0])
  })

  it('keeps distinct die spends for the same piece', () => {
    const moves = uniqueMoves([
      trackMove(0, 3, 9, 0),
      trackMove(0, 5, 11, 1),
    ])
    expect(moves).toHaveLength(2)
  })
})

describe('soleUniqueLegalMove', () => {
  it('returns the only unique board move', () => {
    const state = fixture(
      [padPieces(track(START_SQUARES.se)), padPieces(nest())],
      { remainingDice: [1], lastRoll: [1, 2] },
    )
    const sole = soleUniqueLegalMove(state)
    expect(sole).not.toBeNull()
    expect(sole?.pieceIndex).toBe(0)
    expect(sole?.value).toBe(1)
  })

  it('picks larger die when one origin has only non-capturing spends', () => {
    const state = fixture(
      [padPieces(track(START_SQUARES.se)), padPieces(nest())],
      { remainingDice: [1, 2], lastRoll: [1, 2] },
    )
    const sole = soleUniqueLegalMove(state)
    expect(sole).not.toBeNull()
    expect(sole?.value).toBe(2)
    expect(sole?.pieceIndex).toBe(0)
  })

  it('returns null when a same-origin die spend would capture', () => {
    const start = START_SQUARES.se
    const state = fixture(
      [padPieces(track(start)), padPieces(track(start + 2))],
      { remainingDice: [1, 2], lastRoll: [1, 2] },
    )
    expect(soleUniqueLegalMove(state)).toBeNull()
  })

  it('returns null when two pieces are playable', () => {
    const state = fixture(
      [
        padPieces(track(START_SQUARES.se), track(START_SQUARES.se + 3)),
        padPieces(nest()),
      ],
      { remainingDice: [1], lastRoll: [1, 3] },
    )
    expect(soleUniqueLegalMove(state)).toBeNull()
  })

  it('treats same-square stack spends as one choice', () => {
    const start = START_SQUARES.se
    const state = fixture(
      [padPieces(track(start), track(start)), padPieces(nest())],
      { remainingDice: [2], lastRoll: [5, 2] },
    )
    const sole = soleUniqueLegalMove(state)
    expect(sole).not.toBeNull()
    expect(sole?.value).toBe(2)
    expect(sole?.pieceIndex).toBe(0)
  })
})
