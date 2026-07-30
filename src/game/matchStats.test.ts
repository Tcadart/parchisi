/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { START_SQUARES } from './boardLayout'
import { TRACK_LENGTH } from './constants'
import {
  emptyMatchStats,
  FAIRNESS_CHI2_SKEW,
  FAIRNESS_MIN_ROLLS,
  fairnessSummary,
  finishedCount,
  parseMatchStats,
  pieceProgress,
  PIECE_PROGRESS_MAX,
  PLAYER_PROGRESS_MAX,
  playerProgressPercent,
  playerProgressScore,
  recordCapture,
  recordNestReturn,
  recordRoll,
  trackProgressFromStart,
} from './matchStats'
import { HOME_LENGTH } from './rules'

describe('matchStats progress', () => {
  it('scores nest / start / mid-track / home / finished', () => {
    const seat = 'se' as const
    expect(pieceProgress(seat, { kind: 'nest' })).toBe(0)
    expect(
      pieceProgress(seat, { kind: 'track', index: START_SQUARES.se - 1 }),
    ).toBe(0)
    expect(
      pieceProgress(seat, {
        kind: 'track',
        index: (START_SQUARES.se - 1 + 10) % TRACK_LENGTH,
      }),
    ).toBe(10)
    expect(pieceProgress(seat, { kind: 'home', index: 0 })).toBe(TRACK_LENGTH)
    expect(pieceProgress(seat, { kind: 'home', index: HOME_LENGTH - 1 })).toBe(
      TRACK_LENGTH + HOME_LENGTH - 1,
    )
    expect(pieceProgress(seat, { kind: 'finished' })).toBe(PIECE_PROGRESS_MAX)
  })

  it('sums player progress and percent', () => {
    const seats = ['se', 'nw'] as const
    const pieces = [
      [
        { kind: 'finished' as const },
        { kind: 'finished' as const },
        { kind: 'finished' as const },
        { kind: 'finished' as const },
      ],
      [
        { kind: 'nest' as const },
        { kind: 'nest' as const },
        { kind: 'nest' as const },
        { kind: 'nest' as const },
      ],
    ]
    expect(playerProgressScore([...seats], pieces, 0)).toBe(PLAYER_PROGRESS_MAX)
    expect(playerProgressPercent([...seats], pieces, 0)).toBe(100)
    expect(playerProgressPercent([...seats], pieces, 1)).toBe(0)
    expect(finishedCount(pieces, 0)).toBe(4)
    expect(finishedCount(pieces, 1)).toBe(0)
  })

  it('trackProgressFromStart wraps clockwise from start', () => {
    const start = START_SQUARES.nw - 1
    expect(trackProgressFromStart('nw', start)).toBe(0)
    expect(trackProgressFromStart('nw', (start + 5) % TRACK_LENGTH)).toBe(5)
  })
})

describe('matchStats record helpers', () => {
  it('records rolls, captures, and nest returns', () => {
    let stats = emptyMatchStats(2)
    stats = recordRoll(stats, 0, [5, 5])
    expect(stats.players[0]!.rolls).toBe(1)
    expect(stats.players[0]!.doubles).toBe(1)
    expect(stats.players[0]!.faceCounts[4]).toBe(2)

    stats = recordCapture(stats, 0, 1)
    expect(stats.players[0]!.eaten).toBe(1)
    expect(stats.players[1]!.nestReturns).toBe(1)

    stats = recordNestReturn(stats, 1)
    expect(stats.players[1]!.nestReturns).toBe(2)
  })

  it('ignores invalid roll faces', () => {
    const stats = recordRoll(emptyMatchStats(1), 0, [0, 7])
    expect(stats.players[0]!.rolls).toBe(0)
  })
})

describe('matchStats fairness', () => {
  it('labels empty / few rolls as tooFew', () => {
    expect(fairnessSummary(emptyMatchStats(1).players[0]!).label).toBe('tooFew')
    let stats = emptyMatchStats(1)
    for (let i = 0; i < FAIRNESS_MIN_ROLLS - 1; i++) {
      stats = recordRoll(stats, 0, [1, 2])
    }
    expect(fairnessSummary(stats.players[0]!).label).toBe('tooFew')
  })

  it('labels uniform sample as balanced once enough rolls', () => {
    let stats = emptyMatchStats(1)
    // 12 rolls covering faces evenly: (1,2)(3,4)(5,6) × 4
    for (let i = 0; i < 4; i++) {
      stats = recordRoll(stats, 0, [1, 2])
      stats = recordRoll(stats, 0, [3, 4])
      stats = recordRoll(stats, 0, [5, 6])
    }
    const summary = fairnessSummary(stats.players[0]!)
    expect(stats.players[0]!.rolls).toBe(FAIRNESS_MIN_ROLLS)
    expect(summary.chiSquare).toBe(0)
    expect(summary.label).toBe('balanced')
  })

  it('labels obvious skew as skewed', () => {
    let stats = emptyMatchStats(1)
    for (let i = 0; i < FAIRNESS_MIN_ROLLS; i++) {
      stats = recordRoll(stats, 0, [6, 6])
    }
    const summary = fairnessSummary(stats.players[0]!)
    expect(summary.chiSquare).toBeGreaterThan(FAIRNESS_CHI2_SKEW)
    expect(summary.label).toBe('skewed')
  })
})

describe('parseMatchStats', () => {
  it('defaults when missing and round-trips valid data', () => {
    expect(parseMatchStats(undefined, 3)).toEqual(emptyMatchStats(3))
    const stats = recordCapture(emptyMatchStats(2), 0, 1)
    expect(parseMatchStats(stats, 2)).toEqual(stats)
    expect(parseMatchStats({ players: [] }, 2)).toBeNull()
  })
})
