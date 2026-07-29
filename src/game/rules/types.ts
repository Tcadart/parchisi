import type { HomeSeat } from '../homeSeats'
import type { EndCondition, GameState, LegalMove } from '../types'

export type VariantId = 'regular'

/** Swappable rule pack. UI talks to this; variants plug in here. */
export type RuleSet = {
  id: VariantId
  label: string

  createInitialState: (
    seats: HomeSeat[],
    endCondition?: EndCondition,
  ) => GameState

  /** Roll both dice and enter moving (or skip if nothing legal). */
  rollDice: (state: GameState, roll?: [number, number]) => GameState

  /** All legal spend options for the current player’s remaining dice. */
  listLegalMoves: (state: GameState) => LegalMove[]

  /** Apply one chosen die to one piece. */
  applyMove: (state: GameState, move: LegalMove) => GameState

  /** True when current player has finished all pieces. */
  hasWon: (state: GameState, playerIndex: number) => boolean
}

export type RuleRegistry = Record<VariantId, RuleSet>
