import { rollNestExitMercyDice } from './dice'
import { forcedNestExitMove, NEST_EXIT_VALUE } from './rules/regular'
import type { GameState } from './types'

/** Tunable policy for Easy entropy (v1 defaults; evolve here, not in App). */
export type EasyEntropyPolicy = {
  streakLimit: number
  /** At roll time, at most this many track/home pieces counts as "stuck". */
  maxOnBoardForStuck: number
  buildMercyRoll: () => [number, number]
}

export const DEFAULT_EASY_ENTROPY_POLICY: EasyEntropyPolicy = {
  streakLimit: 3,
  maxOnBoardForStuck: 1,
  buildMercyRoll: () => rollNestExitMercyDice(NEST_EXIT_VALUE),
}

export type EasyEntropyCycleSnap = {
  playerIndex: number
  nestCount: number
  onBoardCount: number
}

function nestCount(state: GameState, playerIndex: number): number {
  return state.pieces[playerIndex].filter((p) => p.kind === 'nest').length
}

function onBoardCount(state: GameState, playerIndex: number): number {
  return state.pieces[playerIndex].filter(
    (p) => p.kind === 'track' || p.kind === 'home',
  ).length
}

function hasNestPiece(state: GameState, playerIndex: number): boolean {
  return nestCount(state, playerIndex) > 0
}

/** True when a nest exit on 5 would be legal for the current player. */
export function nestExitWouldBeLegal(state: GameState): boolean {
  const probe: GameState = {
    ...state,
    phase: 'moving',
    remainingDice: [NEST_EXIT_VALUE, 1],
    consecutiveDoubles: 0,
    blockadeBreakFrozenPieceIndices: [],
  }
  return forcedNestExitMove(probe) !== null
}

export function captureCycleSnap(
  state: GameState,
  playerIndex: number,
): EasyEntropyCycleSnap {
  return {
    playerIndex,
    nestCount: nestCount(state, playerIndex),
    onBoardCount: onBoardCount(state, playerIndex),
  }
}

function setStreak(
  state: GameState,
  playerIndex: number,
  value: number,
): GameState {
  const easyEntropyStreak = [...state.easyEntropyStreak]
  easyEntropyStreak[playerIndex] = value
  return { ...state, easyEntropyStreak }
}

function bumpStreak(state: GameState, playerIndex: number): GameState {
  const cur = state.easyEntropyStreak[playerIndex] ?? 0
  return setStreak(state, playerIndex, cur + 1)
}

/**
 * When Easy entropy is on and the seat is due a mercy boost, return forced dice.
 * Explicit debug rolls always win (returns undefined).
 */
export function resolveMercyRoll(
  state: GameState,
  enabled: boolean,
  explicitRoll?: [number, number],
  policy: EasyEntropyPolicy = DEFAULT_EASY_ENTROPY_POLICY,
): [number, number] | undefined {
  if (!enabled || explicitRoll !== undefined) return undefined
  const playerIndex = state.currentPlayer
  const streak = state.easyEntropyStreak[playerIndex] ?? 0
  if (streak < policy.streakLimit) return undefined
  if (!hasNestPiece(state, playerIndex)) return undefined
  if (!nestExitWouldBeLegal(state)) return undefined
  return policy.buildMercyRoll()
}

/**
 * After an unplayable roll (or immediately after applying mercy).
 * Mercy always resets the seat streak.
 */
export function withStreakAfterUnplayable(
  state: GameState,
  playerIndex: number,
  opts: { mercyApplied: boolean },
): GameState {
  if (opts.mercyApplied) return setStreak(state, playerIndex, 0)
  if (!hasNestPiece(state, playerIndex)) {
    return setStreak(state, playerIndex, 0)
  }
  return bumpStreak(state, playerIndex)
}

/**
 * After a playable roll’s moving phase ends (phase rolling/won).
 * Uses the cycle snapshot taken at roll time.
 */
export function withStreakAfterTurnEnd(
  stateAfter: GameState,
  snap: EasyEntropyCycleSnap,
  policy: EasyEntropyPolicy = DEFAULT_EASY_ENTROPY_POLICY,
): GameState {
  const { playerIndex } = snap
  const nestAfter = nestCount(stateAfter, playerIndex)
  const nestExit = nestAfter < snap.nestCount
  const stillHasNest = nestAfter > 0
  const stuckAtRoll = snap.onBoardCount <= policy.maxOnBoardForStuck

  if (stillHasNest && stuckAtRoll && !nestExit) {
    return bumpStreak(stateAfter, playerIndex)
  }
  return setStreak(stateAfter, playerIndex, 0)
}
