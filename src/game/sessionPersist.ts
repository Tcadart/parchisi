import {
  HOME_COLOR_COMBO_COUNT,
  MIDDLE_SHRINK_MAX,
  type BoardSettings,
} from './boardSettings'
import { TRACK_LENGTH } from './constants'
import { HOME_SEATS, type HomeSeat } from './homeSeats'
import { HOME_LENGTH, PIECES_PER_PLAYER } from './rules'
import type { GameState, PiecePos, TurnPhase } from './types'

export const SESSION_STORAGE_KEY = 'parcheesi.session.v1'
export const SESSION_VERSION = 1 as const

export type PersistedSession = {
  version: typeof SESSION_VERSION
  settings: BoardSettings
  playerCount: 2 | 3 | 4
  game: GameState | null
  playerLastRolls: ([number, number] | null)[]
}

const HOME_SEAT_SET = new Set<string>(HOME_SEATS)
const TURN_PHASES = new Set<TurnPhase>(['rolling', 'moving', 'won'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isDieFace(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 6
}

function isDiePair(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    isDieFace(value[0]) &&
    isDieFace(value[1])
  )
}

function isHomeSeat(value: unknown): value is HomeSeat {
  return typeof value === 'string' && HOME_SEAT_SET.has(value)
}

function isPiecePos(value: unknown): value is PiecePos {
  if (!isRecord(value) || typeof value.kind !== 'string') return false
  switch (value.kind) {
    case 'nest':
    case 'finished':
      return true
    case 'track':
      return (
        typeof value.index === 'number' &&
        Number.isInteger(value.index) &&
        value.index >= 0 &&
        value.index < TRACK_LENGTH
      )
    case 'home':
      return (
        typeof value.index === 'number' &&
        Number.isInteger(value.index) &&
        value.index >= 0 &&
        value.index < HOME_LENGTH
      )
    default:
      return false
  }
}

function isBoardSettings(value: unknown): value is BoardSettings {
  if (!isRecord(value)) return false
  const { caseNumbers, caseNumberShift, homeColorCombo, middleShrink } = value
  return (
    (caseNumbers === 'normal' || caseNumbers === 'multi') &&
    typeof caseNumberShift === 'number' &&
    Number.isInteger(caseNumberShift) &&
    caseNumberShift >= 1 &&
    caseNumberShift <= TRACK_LENGTH &&
    typeof homeColorCombo === 'number' &&
    Number.isInteger(homeColorCombo) &&
    homeColorCombo >= 1 &&
    homeColorCombo <= HOME_COLOR_COMBO_COUNT &&
    typeof middleShrink === 'number' &&
    Number.isInteger(middleShrink) &&
    middleShrink >= 0 &&
    middleShrink <= MIDDLE_SHRINK_MAX
  )
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false
  if (value.variantId !== 'regular') return false
  if (!Array.isArray(value.seats) || value.seats.length < 2 || value.seats.length > 4) {
    return false
  }
  if (!value.seats.every(isHomeSeat)) return false
  if (new Set(value.seats).size !== value.seats.length) return false

  const n = value.seats.length
  if (!Array.isArray(value.pieces) || value.pieces.length !== n) return false
  for (const playerPieces of value.pieces) {
    if (!Array.isArray(playerPieces) || playerPieces.length !== PIECES_PER_PLAYER) {
      return false
    }
    if (!playerPieces.every(isPiecePos)) return false
  }

  if (
    typeof value.currentPlayer !== 'number' ||
    !Number.isInteger(value.currentPlayer) ||
    value.currentPlayer < 0 ||
    value.currentPlayer >= n
  ) {
    return false
  }

  if (!Array.isArray(value.remainingDice)) return false
  if (!value.remainingDice.every((d) => typeof d === 'number' && Number.isInteger(d) && d >= 1)) {
    return false
  }

  if (value.lastRoll !== null && !isDiePair(value.lastRoll)) return false

  if (
    typeof value.consecutiveDoubles !== 'number' ||
    !Number.isInteger(value.consecutiveDoubles) ||
    value.consecutiveDoubles < 0
  ) {
    return false
  }

  if (typeof value.phase !== 'string' || !TURN_PHASES.has(value.phase as TurnPhase)) {
    return false
  }

  if (value.winner !== null) {
    if (
      typeof value.winner !== 'number' ||
      !Number.isInteger(value.winner) ||
      value.winner < 0 ||
      value.winner >= n
    ) {
      return false
    }
  }

  if (value.phase === 'won' && value.winner === null) return false
  if (value.phase !== 'won' && value.winner !== null) return false

  return true
}

function isPlayerLastRolls(
  value: unknown,
  expectedLength: number,
): value is ([number, number] | null)[] {
  if (!Array.isArray(value) || value.length !== expectedLength) return false
  return value.every((roll) => roll === null || isDiePair(roll))
}

function parseSession(raw: unknown): PersistedSession | null {
  if (!isRecord(raw) || raw.version !== SESSION_VERSION) return null
  if (!isBoardSettings(raw.settings)) return null
  if (raw.playerCount !== 2 && raw.playerCount !== 3 && raw.playerCount !== 4) {
    return null
  }

  const game =
    raw.game === null ? null : isGameState(raw.game) ? raw.game : null
  if (raw.game !== null && game === null) return null

  if (game === null) {
    if (!Array.isArray(raw.playerLastRolls)) return null
    if (
      !raw.playerLastRolls.every((roll) => roll === null || isDiePair(roll))
    ) {
      return null
    }
  } else if (!isPlayerLastRolls(raw.playerLastRolls, game.seats.length)) {
    return null
  }

  return {
    version: SESSION_VERSION,
    settings: raw.settings,
    playerCount: raw.playerCount,
    game,
    playerLastRolls: game === null ? [] : raw.playerLastRolls,
  }
}

/** Load persisted session from sessionStorage; null if missing or invalid. */
export function loadSession(): PersistedSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (raw === null) return null
    return parseSession(JSON.parse(raw) as unknown)
  } catch {
    return null
  }
}

/** Persist session; swallow storage errors so gameplay continues. */
export function saveSession(data: PersistedSession): void {
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(data))
  } catch {
    // private mode / quota — ignore
  }
}
