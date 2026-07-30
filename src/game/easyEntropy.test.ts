/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import type { GameState, PiecePos } from './types'
import {
  captureCycleSnap,
  DEFAULT_EASY_ENTROPY_POLICY,
  nestExitWouldBeLegal,
  resolveMercyRoll,
  withStreakAfterTurnEnd,
  withStreakAfterUnplayable,
} from './easyEntropy'
import { NEST_EXIT_VALUE, regularRules } from './rules/regular'
import { START_SQUARES } from './boardLayout'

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
  const base = regularRules.createInitialState(['se', 'nw'])
  return {
    ...base,
    pieces,
    phase: 'rolling',
    ...overrides,
  }
}

describe('easyEntropy', () => {
  it('init streak is zeros matching seats', () => {
    const state = regularRules.createInitialState(['se', 'nw', 'ne'])
    expect(state.easyEntropyStreak).toEqual([0, 0, 0])
  })

  it('nestExitWouldBeLegal is true with nest pieces and open start', () => {
    const state = fixture([padPieces(), padPieces()])
    expect(nestExitWouldBeLegal(state)).toBe(true)
  })

  it('nestExitWouldBeLegal is false when start is own-blockaded', () => {
    const start = track(START_SQUARES.se)
    const state = fixture([
      padPieces(nest(), start, start),
      padPieces(),
    ])
    expect(nestExitWouldBeLegal(state)).toBe(false)
  })

  it('resolveMercyRoll skips when disabled, below limit, or debug roll set', () => {
    const state = fixture([padPieces(), padPieces()], {
      easyEntropyStreak: [3, 0],
    })
    expect(resolveMercyRoll(state, false)).toBeUndefined()
    expect(
      resolveMercyRoll(
        fixture([padPieces(), padPieces()], { easyEntropyStreak: [2, 0] }),
        true,
      ),
    ).toBeUndefined()
    expect(resolveMercyRoll(state, true, [1, 2])).toBeUndefined()
  })

  it('resolveMercyRoll returns a nest-exit face when due', () => {
    const state = fixture([padPieces(), padPieces()], {
      easyEntropyStreak: [3, 0],
    })
    const policy = {
      ...DEFAULT_EASY_ENTROPY_POLICY,
      buildMercyRoll: () => [NEST_EXIT_VALUE, 4] as [number, number],
    }
    expect(resolveMercyRoll(state, true, undefined, policy)).toEqual([
      NEST_EXIT_VALUE,
      4,
    ])
  })

  it('withStreakAfterUnplayable increments when nest pieces remain', () => {
    const state = fixture([padPieces(), padPieces()], {
      easyEntropyStreak: [1, 0],
    })
    const next = withStreakAfterUnplayable(state, 0, { mercyApplied: false })
    expect(next.easyEntropyStreak[0]).toBe(2)
  })

  it('withStreakAfterUnplayable resets on mercy', () => {
    const state = fixture([padPieces(), padPieces()], {
      easyEntropyStreak: [3, 0],
    })
    const next = withStreakAfterUnplayable(state, 0, { mercyApplied: true })
    expect(next.easyEntropyStreak[0]).toBe(0)
  })

  it('withStreakAfterTurnEnd increments when stuck and no nest exit', () => {
    const before = fixture([
      padPieces(track(START_SQUARES.se)),
      padPieces(),
    ])
    const snap = captureCycleSnap(before, 0)
    expect(snap.onBoardCount).toBe(1)
    expect(snap.nestCount).toBe(3)
    const after = {
      ...before,
      easyEntropyStreak: [0, 0],
      phase: 'rolling' as const,
      currentPlayer: 1,
    }
    const next = withStreakAfterTurnEnd(after, snap)
    expect(next.easyEntropyStreak[0]).toBe(1)
  })

  it('withStreakAfterTurnEnd resets after a nest exit', () => {
    const before = fixture([padPieces(), padPieces()], {
      easyEntropyStreak: [2, 0],
    })
    const snap = captureCycleSnap(before, 0)
    const after = fixture(
      [padPieces(track(START_SQUARES.se)), padPieces()],
      { easyEntropyStreak: [2, 0], phase: 'rolling', currentPlayer: 1 },
    )
    const next = withStreakAfterTurnEnd(after, snap)
    expect(next.easyEntropyStreak[0]).toBe(0)
  })

  it('withStreakAfterTurnEnd resets when more than one piece was on board', () => {
    const before = fixture([
      padPieces(track(START_SQUARES.se), track(START_SQUARES.se + 1)),
      padPieces(),
    ])
    const snap = captureCycleSnap(before, 0)
    expect(snap.onBoardCount).toBe(2)
    const after = {
      ...before,
      easyEntropyStreak: [2, 0],
      phase: 'rolling' as const,
      currentPlayer: 1,
    }
    const next = withStreakAfterTurnEnd(after, snap)
    expect(next.easyEntropyStreak[0]).toBe(0)
  })
})
