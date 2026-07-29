import type { HomeSeat } from './homeSeats'
import type { VariantId } from './rules/types'

/** Where a piece sits on the board. Track/home indices are 0-based. */
export type PiecePos =
  | { kind: 'nest' }
  | { kind: 'track'; index: number }
  | { kind: 'home'; index: number }
  | { kind: 'finished' }

export type TurnPhase = 'rolling' | 'moving' | 'won'

export type GameState = {
  variantId: VariantId
  /** Active players in turn order (seat = nest / start / home). */
  seats: HomeSeat[]
  /** pieces[playerIndex][pieceIndex] */
  pieces: PiecePos[][]
  currentPlayer: number
  /** Dice still available this turn (empty while rolling / after turn). */
  remainingDice: number[]
  /** Raw roll for UI; null before first roll of the turn. */
  lastRoll: [number, number] | null
  consecutiveDoubles: number
  phase: TurnPhase
  winner: number | null
}

/** One legal application of a die value to a piece. */
export type LegalMove = {
  playerIndex: number
  pieceIndex: number
  /** Die face / bonus value to spend. */
  value: number
  /** Index into `remainingDice` when spending a rolled die; null for bonuses. */
  dieIndex: number | null
  to: PiecePos
  captures: { playerIndex: number; pieceIndex: number } | null
}
