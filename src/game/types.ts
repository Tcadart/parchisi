import type { HomeSeat } from './homeSeats'
import type { VariantId } from './rules/types'

/** Where a piece sits on the board. Track/home indices are 0-based. */
export type PiecePos =
  | { kind: 'nest' }
  | { kind: 'track'; index: number }
  | { kind: 'home'; index: number }
  | { kind: 'finished' }

export type TurnPhase = 'rolling' | 'moving' | 'won'

/** When the match ends relative to players finishing all pieces. */
export type EndCondition = 'firstWins' | 'untilOneLeft'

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
  /** `firstWins` = stop on first complete; `untilOneLeft` = play for placings. */
  endCondition: EndCondition
  /** Player indexes in the order they finished all pieces (last place appended at end). */
  finishOrder: number[]
  /** Current-player piece indexes frozen after a forced blockade break this turn. */
  blockadeBreakFrozenPieceIndices: number[]
  /**
   * Per-seat fruitless-turn streak for Easy entropy (session-persisted).
   * Length matches `seats`; unused when the setting is off.
   */
  easyEntropyStreak: number[]
}

/** One legal application of die value(s) to a piece. */
export type LegalMove = {
  playerIndex: number
  pieceIndex: number
  /** Die face / bonus value to spend (bonuses live in `remainingDice` too). */
  value: number
  /** Indices into `remainingDice` being spent (one die, or both for sum-to-5 nest exit). */
  dieIndices: number[]
  to: PiecePos
  captures: { playerIndex: number; pieceIndex: number } | null
}
