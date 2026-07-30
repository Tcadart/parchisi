import { START_SQUARES } from './boardLayout'
import { TRACK_LENGTH } from './constants'
import type { HomeSeat } from './homeSeats'
import { HOME_LENGTH, PIECES_PER_PLAYER } from './rules'
import type { PiecePos } from './types'

/** Max progress units for one piece (track + home corridor, finished = max). */
export const PIECE_PROGRESS_MAX = TRACK_LENGTH + HOME_LENGTH

/** Max progress units for one player (all pieces finished). */
export const PLAYER_PROGRESS_MAX = PIECES_PER_PLAYER * PIECE_PROGRESS_MAX

/** Need at least this many rolls before Balanced / Skewed labels. */
export const FAIRNESS_MIN_ROLLS = 12

/**
 * Chi-square critical value (df = 5, ~alpha 0.05). Above → Skewed.
 * Documented in the Stats panel info popover.
 */
export const FAIRNESS_CHI2_SKEW = 11.07

export type FaceCounts = [number, number, number, number, number, number]

export type PlayerMatchStats = {
  /** Captures this seat caused. */
  eaten: number
  /** Times this seat's pieces returned to nest (captured or doubles penalty). */
  nestReturns: number
  /** Counts for faces 1..6 (index 0 = face 1). */
  faceCounts: FaceCounts
  /** Number of two-dice rolls recorded. */
  rolls: number
  /** Rolls that were doubles. */
  doubles: number
}

export type MatchStats = {
  players: PlayerMatchStats[]
}

export type FairnessLabel = 'tooFew' | 'balanced' | 'skewed'

export type FairnessSummary = {
  label: FairnessLabel
  /** Chi-square on face counts; null when rolls === 0. */
  chiSquare: number | null
  /** Observed doubles rate 0..1; null when rolls === 0. */
  doublesRate: number | null
  /** Expected doubles rate for fair dice. */
  expectedDoublesRate: number
  /** Expected count per face for current sample. */
  expectedPerFace: number
}

function emptyFaceCounts(): FaceCounts {
  return [0, 0, 0, 0, 0, 0]
}

export function emptyPlayerStats(): PlayerMatchStats {
  return {
    eaten: 0,
    nestReturns: 0,
    faceCounts: emptyFaceCounts(),
    rolls: 0,
    doubles: 0,
  }
}

export function emptyMatchStats(playerCount: number): MatchStats {
  return {
    players: Array.from({ length: playerCount }, () => emptyPlayerStats()),
  }
}

function clonePlayer(p: PlayerMatchStats): PlayerMatchStats {
  return {
    eaten: p.eaten,
    nestReturns: p.nestReturns,
    faceCounts: [...p.faceCounts] as FaceCounts,
    rolls: p.rolls,
    doubles: p.doubles,
  }
}

function withPlayer(
  stats: MatchStats,
  playerIndex: number,
  update: (p: PlayerMatchStats) => PlayerMatchStats,
): MatchStats {
  if (playerIndex < 0 || playerIndex >= stats.players.length) return stats
  const players = stats.players.map(clonePlayer)
  players[playerIndex] = update(players[playerIndex]!)
  return { players }
}

/** Record one committed two-dice roll for a seat. */
export function recordRoll(
  stats: MatchStats,
  playerIndex: number,
  roll: [number, number],
): MatchStats {
  const [a, b] = roll
  if (a < 1 || a > 6 || b < 1 || b > 6) return stats
  return withPlayer(stats, playerIndex, (p) => {
    const faceCounts = [...p.faceCounts] as FaceCounts
    faceCounts[a - 1]! += 1
    faceCounts[b - 1]! += 1
    return {
      ...p,
      faceCounts,
      rolls: p.rolls + 1,
      doubles: p.doubles + (a === b ? 1 : 0),
    }
  })
}

/** Record a capture: eater gains eaten, victim gains nest return. */
export function recordCapture(
  stats: MatchStats,
  eaterIndex: number,
  victimIndex: number,
): MatchStats {
  let next = withPlayer(stats, eaterIndex, (p) => ({
    ...p,
    eaten: p.eaten + 1,
  }))
  next = withPlayer(next, victimIndex, (p) => ({
    ...p,
    nestReturns: p.nestReturns + 1,
  }))
  return next
}

/** Record one piece sent to nest (e.g. doubles penalty). */
export function recordNestReturn(
  stats: MatchStats,
  playerIndex: number,
): MatchStats {
  return withPlayer(stats, playerIndex, (p) => ({
    ...p,
    nestReturns: p.nestReturns + 1,
  }))
}

/** Steps clockwise from seat start on the main track (0 at own start). */
export function trackProgressFromStart(
  seat: HomeSeat,
  trackIndex: number,
): number {
  const startIdx = START_SQUARES[seat] - 1
  return (trackIndex - startIdx + TRACK_LENGTH) % TRACK_LENGTH
}

/** Progress units for one piece (0 … PIECE_PROGRESS_MAX). */
export function pieceProgress(seat: HomeSeat, pos: PiecePos): number {
  switch (pos.kind) {
    case 'nest':
      return 0
    case 'track':
      return trackProgressFromStart(seat, pos.index)
    case 'home':
      return TRACK_LENGTH + pos.index
    case 'finished':
      return PIECE_PROGRESS_MAX
  }
}

export function playerProgressScore(
  seats: HomeSeat[],
  pieces: PiecePos[][],
  playerIndex: number,
): number {
  const seat = seats[playerIndex]
  const playerPieces = pieces[playerIndex]
  if (!seat || !playerPieces) return 0
  return playerPieces.reduce((sum, pos) => sum + pieceProgress(seat, pos), 0)
}

export function playerProgressPercent(
  seats: HomeSeat[],
  pieces: PiecePos[][],
  playerIndex: number,
): number {
  const score = playerProgressScore(seats, pieces, playerIndex)
  return Math.round((100 * score) / PLAYER_PROGRESS_MAX)
}

export function finishedCount(
  pieces: PiecePos[][],
  playerIndex: number,
): number {
  const playerPieces = pieces[playerIndex]
  if (!playerPieces) return 0
  return playerPieces.filter((p) => p.kind === 'finished').length
}

export function fairnessSummary(player: PlayerMatchStats): FairnessSummary {
  const expectedDoublesRate = 1 / 6
  if (player.rolls === 0) {
    return {
      label: 'tooFew',
      chiSquare: null,
      doublesRate: null,
      expectedDoublesRate,
      expectedPerFace: 0,
    }
  }

  const faceTotal = player.rolls * 2
  const expectedPerFace = faceTotal / 6
  let chiSquare = 0
  for (const obs of player.faceCounts) {
    const diff = obs - expectedPerFace
    chiSquare += (diff * diff) / expectedPerFace
  }

  const doublesRate = player.doubles / player.rolls
  let label: FairnessLabel = 'tooFew'
  if (player.rolls >= FAIRNESS_MIN_ROLLS) {
    label = chiSquare > FAIRNESS_CHI2_SKEW ? 'skewed' : 'balanced'
  }

  return {
    label,
    chiSquare,
    doublesRate,
    expectedDoublesRate,
    expectedPerFace,
  }
}

function isFaceCounts(value: unknown): value is FaceCounts {
  return (
    Array.isArray(value) &&
    value.length === 6 &&
    value.every(
      (n) => typeof n === 'number' && Number.isInteger(n) && n >= 0,
    )
  )
}

function isPlayerMatchStats(value: unknown): value is PlayerMatchStats {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const v = value as Record<string, unknown>
  return (
    typeof v.eaten === 'number' &&
    Number.isInteger(v.eaten) &&
    v.eaten >= 0 &&
    typeof v.nestReturns === 'number' &&
    Number.isInteger(v.nestReturns) &&
    v.nestReturns >= 0 &&
    isFaceCounts(v.faceCounts) &&
    typeof v.rolls === 'number' &&
    Number.isInteger(v.rolls) &&
    v.rolls >= 0 &&
    typeof v.doubles === 'number' &&
    Number.isInteger(v.doubles) &&
    v.doubles >= 0 &&
    v.doubles <= v.rolls
  )
}

/**
 * Parse persisted match stats. Null if invalid.
 * When value is missing/undefined, returns empty stats for expectedLength.
 */
export function parseMatchStats(
  value: unknown,
  expectedLength: number,
): MatchStats | null {
  if (value === undefined || value === null) {
    return emptyMatchStats(expectedLength)
  }
  if (typeof value !== 'object' || Array.isArray(value)) return null
  const players = (value as Record<string, unknown>).players
  if (!Array.isArray(players) || players.length !== expectedLength) return null
  if (!players.every(isPlayerMatchStats)) return null
  return {
    players: players.map((p) => ({
      eaten: p.eaten,
      nestReturns: p.nestReturns,
      faceCounts: [...p.faceCounts] as FaceCounts,
      rolls: p.rolls,
      doubles: p.doubles,
    })),
  }
}
