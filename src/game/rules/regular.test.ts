/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { START_SQUARES } from '../boardLayout'
import type { GameState, PiecePos } from '../types'
import {
  applyDoublesPenalty,
  CAPTURE_BONUS,
  FINISH_BONUS,
  isDoublesPenaltyPending,
  regularRules,
} from './regular'

const { createInitialState, rollDice, listLegalMoves, applyMove, hasWon } =
  regularRules

const nest = (): PiecePos => ({ kind: 'nest' })

function padPieces(...placed: PiecePos[]): PiecePos[] {
  const out = placed.map((p) => ({ ...p }))
  while (out.length < 4) out.push(nest())
  return out
}

/** 2-seat fixture (se then nw). Default phase moving. */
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

function track(display: number): PiecePos {
  return { kind: 'track', index: display - 1 }
}

describe('regular rules', () => {
  it('exits nest on a single 5', () => {
    let state = createInitialState(['se', 'nw'])
    state = rollDice(state, [5, 2])
    const move = listLegalMoves(state).find(
      (m) => m.pieceIndex === 0 && m.value === 5,
    )
    expect(move?.to).toEqual(track(START_SQUARES.se))
    state = applyMove(state, move!)
    expect(state.pieces[0][0]).toEqual(track(START_SQUARES.se))
  })

  it('exits nest when dice sum to 5', () => {
    let state = createInitialState(['se', 'nw'])
    state = rollDice(state, [2, 3])
    const move = listLegalMoves(state)[0]
    expect(move?.dieIndices).toEqual([0, 1])
    state = applyMove(state, move!)
    expect(state.pieces[0][0]).toEqual(track(START_SQUARES.se))
  })

  it('forces nest exit when a usable 5 is available', () => {
    const state = fixture(
      [
        padPieces(nest(), track(6)),
        padPieces(nest()),
      ],
      { remainingDice: [5, 3], lastRoll: [5, 3] },
    )
    const moves = listLegalMoves(state)
    expect(moves.length).toBeGreaterThan(0)
    expect(moves.every((m) => state.pieces[0][m.pieceIndex].kind === 'nest')).toBe(
      true,
    )
  })

  it('captures on non-safe and queues +20', () => {
    const state = fixture(
      [
        padPieces(track(6)),
        padPieces(track(7)),
      ],
      { remainingDice: [1], lastRoll: [1, 2] },
    )
    const move = listLegalMoves(state).find((m) => m.pieceIndex === 0)
    expect(move?.captures).toEqual({ playerIndex: 1, pieceIndex: 0 })
    const next = applyMove(state, move!)
    expect(next.pieces[1][0]).toEqual(nest())
    expect(next.remainingDice).toContain(CAPTURE_BONUS)
  })

  it('cannot land on a gray safe occupied by an opponent', () => {
    const state = fixture(
      [
        padPieces(track(11)),
        padPieces(track(12)),
      ],
      { remainingDice: [1], lastRoll: [1, 3] },
    )
    expect(listLegalMoves(state).filter((m) => m.pieceIndex === 0)).toEqual([])
  })

  it('captures a single opponent on start when exiting nest', () => {
    const state = fixture(
      [
        padPieces(nest()),
        padPieces(track(START_SQUARES.se)),
      ],
      { remainingDice: [5, 1], lastRoll: [5, 1] },
    )
    const move = listLegalMoves(state).find((m) => m.value === 5)
    expect(move?.captures).toEqual({ playerIndex: 1, pieceIndex: 0 })
    const next = applyMove(state, move!)
    expect(next.pieces[1][0]).toEqual(nest())
    expect(next.remainingDice).toContain(CAPTURE_BONUS)
  })

  it('finishes exactly and queues +10', () => {
    // Second piece on track keeps +10 playable (not discarded).
    const state = fixture(
      [
        padPieces({ kind: 'home', index: 6 }, track(6)),
        padPieces(nest()),
      ],
      { remainingDice: [1], lastRoll: [1, 4] },
    )
    const move = listLegalMoves(state).find((m) => m.pieceIndex === 0)!
    expect(move.to).toEqual({ kind: 'finished' })
    const next = applyMove(state, move)
    expect(next.pieces[0][0]).toEqual({ kind: 'finished' })
    expect(next.remainingDice).toContain(FINISH_BONUS)
  })

  it('cannot land on or pass a blockade', () => {
    const state = fixture(
      [
        padPieces(track(6)),
        padPieces(track(7), track(7)),
      ],
      { remainingDice: [1], lastRoll: [1, 2] },
    )
    expect(listLegalMoves(state).filter((m) => m.pieceIndex === 0)).toEqual([])
  })

  it('keeps the same player after spending doubles', () => {
    let state = fixture(
      [
        padPieces(track(6)),
        padPieces(nest()),
      ],
      { phase: 'rolling' },
    )
    state = rollDice(state, [1, 1])
    expect(state.phase).toBe('moving')
    const first = listLegalMoves(state).find((m) => m.pieceIndex === 0)!
    state = applyMove(state, first)
    if (state.phase === 'moving') {
      const second = listLegalMoves(state).find((m) => m.pieceIndex === 0)!
      state = applyMove(state, second)
    }
    expect(state.currentPlayer).toBe(0)
    expect(state.phase).toBe('rolling')
  })

  it('applies 3rd-doubles penalty to most advanced track piece', () => {
    let state = fixture(
      [
        padPieces(track(6), track(10)),
        padPieces(nest()),
      ],
      {
        phase: 'rolling',
        consecutiveDoubles: 2,
      },
    )
    state = rollDice(state, [3, 3])
    expect(isDoublesPenaltyPending(state)).toBe(true)
    state = applyDoublesPenalty(state)
    expect(state.pieces[0][1]).toEqual(nest())
    expect(state.pieces[0][0]).toEqual(track(6))
    expect(state.currentPlayer).toBe(1)
  })

  it('ends the turn on an unplayable roll', () => {
    let state = createInitialState(['se', 'nw'])
    state = rollDice(state, [1, 2])
    expect(state.phase).toBe('rolling')
    expect(state.currentPlayer).toBe(1)
  })

  it('detects a win when all pieces are finished', () => {
    const finished = padPieces(
      { kind: 'finished' },
      { kind: 'finished' },
      { kind: 'finished' },
      { kind: 'finished' },
    )
    const state = fixture([finished, padPieces(nest())])
    expect(hasWon(state, 0)).toBe(true)
    expect(hasWon(state, 1)).toBe(false)
  })
})
