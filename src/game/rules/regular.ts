import { SAFE_SQUARES, START_SQUARES } from '../boardLayout'
import { TRACK_LENGTH } from '../constants'
import { isDoubles, rollTwoDice } from '../dice'
import type { HomeSeat } from '../homeSeats'
import type { EndCondition, GameState, LegalMove, PiecePos } from '../types'
import type { RuleSet } from './types'

export const PIECES_PER_PLAYER = 4
export const HOME_LENGTH = 7
export const NEST_EXIT_VALUE = 5
export const CAPTURE_BONUS = 20
/** Extra spaces after a piece reaches the center (exact finish). */
export const FINISH_BONUS = 10
export const MAX_CONSECUTIVE_DOUBLES = 3

export function isBonusValue(value: number): boolean {
  return value === CAPTURE_BONUS || value === FINISH_BONUS
}

/** Track cell (display 1-68) where that seat turns into the home corridor. */
export const EXIT_SQUARES: Record<HomeSeat, number> = {
  se: 68,
  ne: 17,
  nw: 34,
  sw: 51,
}

const SAFE_SET = new Set<number>([
  ...SAFE_SQUARES,
  ...Object.values(START_SQUARES),
])

function trackIndexFromDisplay(display: number): number {
  return display - 1
}

function displayFromTrackIndex(index: number): number {
  return index + 1
}

function isSafeDisplay(display: number): boolean {
  return SAFE_SET.has(display)
}

function clonePieces(pieces: PiecePos[][]): PiecePos[][] {
  return pieces.map((ps) => ps.map((p) => ({ ...p })))
}

function createInitialState(
  seats: HomeSeat[],
  endCondition: EndCondition = 'untilOneLeft',
): GameState {
  if (seats.length < 2 || seats.length > 4) {
    throw new Error('Regular variant needs 2-4 players')
  }
  return {
    variantId: 'regular',
    seats: [...seats],
    pieces: seats.map(() =>
      Array.from({ length: PIECES_PER_PLAYER }, () => ({ kind: 'nest' })),
    ),
    currentPlayer: 0,
    remainingDice: [],
    lastRoll: null,
    consecutiveDoubles: 0,
    phase: 'rolling',
    winner: null,
    endCondition,
    finishOrder: [],
    blockadeBreakFrozenPieceIndices: [],
    easyEntropyStreak: seats.map(() => 0),
  }
}

function hasWon(state: GameState, playerIndex: number): boolean {
  return state.pieces[playerIndex].every((p) => p.kind === 'finished')
}

function sameSquare(a: PiecePos, b: PiecePos): boolean {
  if (a.kind !== b.kind) return false
  if (a.kind === 'track' && b.kind === 'track') return a.index === b.index
  if (a.kind === 'home' && b.kind === 'home') return a.index === b.index
  return a.kind === b.kind
}

type Occupant = { playerIndex: number; pieceIndex: number; pos: PiecePos }

/**
 * Pieces on `pos`. Track is shared; nest/finished use kind only.
 * Home corridors are per-seat - callers that query home must filter by seat
 * (blockades never form on home, so rules currently only query track).
 */
function occupantsAt(
  state: GameState,
  pos: PiecePos,
  except?: { playerIndex: number; pieceIndex: number },
): Occupant[] {
  const found: Occupant[] = []
  for (let p = 0; p < state.pieces.length; p++) {
    for (let i = 0; i < state.pieces[p].length; i++) {
      if (except && except.playerIndex === p && except.pieceIndex === i) continue
      const piece = state.pieces[p][i]
      if (sameSquare(piece, pos)) {
        found.push({ playerIndex: p, pieceIndex: i, pos: piece })
      }
    }
  }
  return found
}

/** Two same-color pieces on one main-track cell (home corridor never blockades). */
function isBlockadeAt(state: GameState, pos: PiecePos): boolean {
  if (pos.kind !== 'track') return false
  const here = occupantsAt(state, pos)
  if (here.length < 2) return false
  const first = here[0].playerIndex
  return here.every((o) => o.playerIndex === first) && here.length >= 2
}

/**
 * Own track blockades for `currentPlayer`: distinct track indices and the
 * piece indexes sitting on those squares.
 */
function ownBlockades(state: GameState): {
  trackIndices: number[]
  pieceIndices: Set<number>
} {
  const playerIndex = state.currentPlayer
  const pieces = state.pieces[playerIndex]
  const byTrack = new Map<number, number[]>()

  for (let i = 0; i < pieces.length; i++) {
    const pos = pieces[i]
    if (pos.kind !== 'track') continue
    const list = byTrack.get(pos.index) ?? []
    list.push(i)
    byTrack.set(pos.index, list)
  }

  const trackIndices: number[] = []
  const pieceIndices = new Set<number>()
  for (const [trackIndex, idxs] of byTrack) {
    if (idxs.length < 2) continue
    trackIndices.push(trackIndex)
    for (const i of idxs) pieceIndices.add(i)
  }
  return { trackIndices, pieceIndices }
}

/**
 * Doubles + own blockade: only moves that move a blockade piece are legal.
 * Empty when not doubles, bonuses pending, no blockade, or no break is playable
 * (caller then waives and falls through to nest exit / free moves).
 */
function listForcedBlockadeBreakMoves(state: GameState): LegalMove[] {
  if (!state.lastRoll || !isDoubles(state.lastRoll)) return []
  if (state.remainingDice.some(isBonusValue)) return []
  const { pieceIndices } = ownBlockades(state)
  if (pieceIndices.size === 0) return []
  return listMovesForValues(state, () => true).filter((m) =>
    pieceIndices.has(m.pieceIndex),
  )
}

/**
 * Walk `steps` forward for `seat`. Returns null if blocked / overshoot.
 * Does not resolve capture occupancy (caller checks landing).
 * Home stretch: own pieces may share / pass cells (classic).
 */
function pathAfterSteps(
  state: GameState,
  seat: HomeSeat,
  from: PiecePos,
  steps: number,
): PiecePos | null {
  if (steps <= 0) return null

  let pos: PiecePos = { ...from }
  const exitIdx = trackIndexFromDisplay(EXIT_SQUARES[seat])

  for (let s = 0; s < steps; s++) {
    const next = stepOnce(pos, exitIdx)
    if (!next) return null
    // Nobody may pass or land on a track blockade.
    if (isBlockadeAt(state, next)) return null
    pos = next
  }

  return pos
}

function stepOnce(pos: PiecePos, exitIdx: number): PiecePos | null {
  if (pos.kind === 'nest' || pos.kind === 'finished') return null

  if (pos.kind === 'home') {
    if (pos.index + 1 === HOME_LENGTH) return { kind: 'finished' }
    if (pos.index + 1 > HOME_LENGTH) return null
    return { kind: 'home', index: pos.index + 1 }
  }

  // track
  if (pos.index === exitIdx) {
    return { kind: 'home', index: 0 }
  }

  const nextIndex = (pos.index + 1) % TRACK_LENGTH
  return { kind: 'track', index: nextIndex }
}

/**
 * Intermediate + destination cells for animating a piece from `from` to `to`.
 * Nest returns are a single hop; forward moves walk the track / home stretch.
 */
export function pathCells(
  from: PiecePos,
  to: PiecePos,
  seat: HomeSeat,
): PiecePos[] {
  if (sameSquare(from, to)) return []
  if (to.kind === 'nest') return [{ kind: 'nest' }]
  if (from.kind === 'nest') return [{ ...to }]

  const exitIdx = trackIndexFromDisplay(EXIT_SQUARES[seat])
  const path: PiecePos[] = []
  let pos: PiecePos = { ...from }
  const maxSteps = TRACK_LENGTH + HOME_LENGTH + 2
  for (let i = 0; i < maxSteps; i++) {
    const next = stepOnce(pos, exitIdx)
    if (!next) break
    path.push(next)
    if (sameSquare(next, to)) return path
    pos = next
  }
  return [{ ...to }]
}

function captureOnLanding(
  state: GameState,
  playerIndex: number,
  to: PiecePos,
): { playerIndex: number; pieceIndex: number } | null {
  if (to.kind !== 'track') return null
  const display = displayFromTrackIndex(to.index)
  if (isSafeDisplay(display)) return null

  const others = occupantsAt(state, to).filter((o) => o.playerIndex !== playerIndex)
  if (others.length === 0) return null
  // Blockade of opponents cannot be landed on (already blocked). Single opponent → capture.
  if (others.length === 1) {
    return { playerIndex: others[0].playerIndex, pieceIndex: others[0].pieceIndex }
  }
  return null
}

function sameDieIndices(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false
  const sa = [...a].sort((x, y) => x - y)
  const sb = [...b].sort((x, y) => x - y)
  return sa.every((v, i) => v === sb[i])
}

function dieIndicesKey(indices: number[]): string {
  return [...indices].sort((a, b) => a - b).join(',')
}

function movesForPieceValue(
  state: GameState,
  playerIndex: number,
  pieceIndex: number,
  value: number,
  dieIndices: number[],
): LegalMove | null {
  const seat = state.seats[playerIndex]
  const from = state.pieces[playerIndex][pieceIndex]
  const except = { playerIndex, pieceIndex }

  if (from.kind === 'finished') return null

  if (from.kind === 'nest') {
    if (value !== NEST_EXIT_VALUE) return null
    const to: PiecePos = {
      kind: 'track',
      index: trackIndexFromDisplay(START_SQUARES[seat]),
    }
    if (isBlockadeAt(state, to)) return null

    const opponents = occupantsAt(state, to).filter(
      (o) => o.playerIndex !== playerIndex,
    )
    // House rule: leaving nest replaces a single opponent on your start
    // (starts are otherwise safe).
    if (opponents.length >= 2) return null
    const captures =
      opponents.length === 1
        ? {
            playerIndex: opponents[0].playerIndex,
            pieceIndex: opponents[0].pieceIndex,
          }
        : null

    return {
      playerIndex,
      pieceIndex,
      value,
      dieIndices,
      to,
      captures,
    }
  }

  const to = pathAfterSteps(state, seat, from, value)
  if (!to) return null

  if (to.kind === 'track') {
    const here = occupantsAt(state, to, except)
    const opponents = here.filter((o) => o.playerIndex !== playerIndex)
    // Classic: different colors cannot share a safe square (nest-exit capture is separate).
    if (
      opponents.length >= 1 &&
      isSafeDisplay(displayFromTrackIndex(to.index))
    ) {
      return null
    }
    if (opponents.length >= 2) return null
    if (isBlockadeAt(state, to)) return null
  }

  return {
    playerIndex,
    pieceIndex,
    value,
    dieIndices,
    to,
    captures: captureOnLanding(state, playerIndex, to),
  }
}

function isPieceFrozen(state: GameState, pieceIndex: number): boolean {
  return state.blockadeBreakFrozenPieceIndices.includes(pieceIndex)
}

/** Other own pieces sharing the moving piece's track cell (blockade partners). */
function partnerPieceIndicesOnSameTrack(
  state: GameState,
  playerIndex: number,
  pieceIndex: number,
): number[] {
  const pos = state.pieces[playerIndex][pieceIndex]
  if (pos.kind !== 'track') return []
  const partners: number[] = []
  const pieces = state.pieces[playerIndex]
  for (let i = 0; i < pieces.length; i++) {
    if (i === pieceIndex) continue
    const p = pieces[i]
    if (p.kind === 'track' && p.index === pos.index) partners.push(i)
  }
  return partners
}

function listMovesForValues(
  state: GameState,
  allowValue: (value: number) => boolean,
): LegalMove[] {
  const playerIndex = state.currentPlayer
  const moves: LegalMove[] = []
  const seen = new Set<string>()

  state.remainingDice.forEach((value, dieIndex) => {
    if (!allowValue(value)) return
    for (let pieceIndex = 0; pieceIndex < PIECES_PER_PLAYER; pieceIndex++) {
      if (isPieceFrozen(state, pieceIndex)) continue
      const move = movesForPieceValue(
        state,
        playerIndex,
        pieceIndex,
        value,
        [dieIndex],
      )
      if (!move) continue
      const key = `${pieceIndex}:${dieIndex}:${value}:${move.to.kind}:${
        move.to.kind === 'track' || move.to.kind === 'home'
          ? move.to.index
          : move.to.kind
      }`
      if (seen.has(key)) continue
      seen.add(key)
      moves.push(move)
    }
  })

  return moves
}

/** Nest exit by spending both rolled dice when they sum to 5 (e.g. 1+4, 2+3). */
function listSumNestExitMoves(state: GameState): LegalMove[] {
  const dice = state.remainingDice
  if (dice.length !== 2) return []
  if (dice.some(isBonusValue)) return []
  if (dice[0] + dice[1] !== NEST_EXIT_VALUE) return []

  const playerIndex = state.currentPlayer
  const dieIndices = [0, 1]
  const moves: LegalMove[] = []
  const seen = new Set<string>()

  for (let pieceIndex = 0; pieceIndex < PIECES_PER_PLAYER; pieceIndex++) {
    if (isPieceFrozen(state, pieceIndex)) continue
    // Only nest pieces - never treat sum-to-5 as a 5-step move on the board.
    if (state.pieces[playerIndex][pieceIndex].kind !== 'nest') continue
    const move = movesForPieceValue(
      state,
      playerIndex,
      pieceIndex,
      NEST_EXIT_VALUE,
      dieIndices,
    )
    if (!move) continue
    const key = `${pieceIndex}:${dieIndicesKey(dieIndices)}:${move.to.kind}:${
      move.to.kind === 'track' || move.to.kind === 'home'
        ? move.to.index
        : move.to.kind
    }`
    if (seen.has(key)) continue
    seen.add(key)
    moves.push(move)
  }

  return moves
}

/**
 * Pending +10/+20 must be spent before any rolled die.
 * If no piece can use the bonus, drop it so remaining dice unlock.
 */
function discardUnplayableBonuses(state: GameState): GameState {
  if (!state.remainingDice.some(isBonusValue)) return state
  const bonusMoves = listMovesForValues(state, isBonusValue)
  if (bonusMoves.length > 0) return state
  return {
    ...state,
    remainingDice: state.remainingDice.filter((v) => !isBonusValue(v)),
  }
}

/** Nest exits that spend a single die showing 5 (not sum-to-5). */
function listSingleNestExitMoves(state: GameState): LegalMove[] {
  const playerIndex = state.currentPlayer
  return listMovesForValues(state, (v) => v === NEST_EXIT_VALUE).filter(
    (m) => state.pieces[playerIndex][m.pieceIndex].kind === 'nest',
  )
}

/**
 * Forced nest exits: sum-to-5 first, else any single-die 5 that can leave nest.
 * Empty when nest is empty or start is own-blockaded (exit illegal).
 */
function listForcedNestExitMoves(state: GameState): LegalMove[] {
  const sumNest = listSumNestExitMoves(state)
  if (sumNest.length > 0) return sumNest
  return listSingleNestExitMoves(state)
}

function listLegalMoves(state: GameState): LegalMove[] {
  if (state.phase !== 'moving') return []
  // Bonus pending → only bonus moves are legal (dice stay locked).
  if (state.remainingDice.some(isBonusValue)) {
    return listMovesForValues(state, isBonusValue)
  }

  // Doubles + blockade: must break (outranks nest exit); waive if unplayable.
  const forcedBreak = listForcedBlockadeBreakMoves(state)
  if (forcedBreak.length > 0) return forcedBreak

  // Nest exit on any usable 5 is mandatory when a nest piece can enter.
  const forcedNest = listForcedNestExitMoves(state)
  if (forcedNest.length > 0) return forcedNest

  return listMovesForValues(state, () => true)
}

/** True while doubles force spending a die on an own-blockade piece. */
export function hasForcedBlockadeBreak(state: GameState): boolean {
  return listForcedBlockadeBreakMoves(state).length > 0
}

/**
 * Auto-break when doubles force a break and the player has exactly one blockade.
 * Stable pick: lowest pieceIndex among legal breaks. Multi-blockade → null (manual).
 */
export function forcedBlockadeBreakMove(state: GameState): LegalMove | null {
  if (state.phase !== 'moving') return null
  const breaks = listForcedBlockadeBreakMoves(state)
  if (breaks.length === 0) return null
  if (ownBlockades(state).trackIndices.length !== 1) return null
  return (
    [...breaks].sort(
      (a, b) =>
        a.pieceIndex - b.pieceIndex ||
        a.dieIndices[0]! - b.dieIndices[0]! ||
        a.value - b.value,
    )[0] ?? null
  )
}

/**
 * First legal forced nest exit (sum-to-5 or single 5), if currently forced.
 * UI auto-applies this so the player does not click the piece.
 * Yields while doubles blockade-break is forced (including multi-blockade).
 */
export function forcedNestExitMove(state: GameState): LegalMove | null {
  if (state.phase !== 'moving') return null
  if (state.remainingDice.some(isBonusValue)) return null
  if (listForcedBlockadeBreakMoves(state).length > 0) return null
  return listForcedNestExitMoves(state)[0] ?? null
}

/** Steps clockwise from seat start; higher = more advanced on the main track. */
function trackProgressFromStart(seat: HomeSeat, trackIndex: number): number {
  const startIdx = trackIndexFromDisplay(START_SQUARES[seat])
  return (trackIndex - startIdx + TRACK_LENGTH) % TRACK_LENGTH
}

/**
 * Most advanced piece on the main track (not nest / home / finished).
 * Tie-break: lowest piece index. Null if none on track.
 */
function mostAdvancedMainTrackPiece(
  state: GameState,
  playerIndex: number,
): number | null {
  const seat = state.seats[playerIndex]
  const pieces = state.pieces[playerIndex]
  let bestIndex: number | null = null
  let bestProgress = -1
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]
    if (p.kind !== 'track') continue
    const progress = trackProgressFromStart(seat, p.index)
    if (bestIndex === null || progress > bestProgress) {
      bestIndex = i
      bestProgress = progress
    }
  }
  return bestIndex
}

/** Third consecutive doubles rolled; App animates badge then calls applyDoublesPenalty. */
export function isDoublesPenaltyPending(state: GameState): boolean {
  return (
    state.phase === 'moving' &&
    state.consecutiveDoubles >= MAX_CONSECUTIVE_DOUBLES &&
    state.remainingDice.length === 0 &&
    state.lastRoll !== null &&
    isDoubles(state.lastRoll)
  )
}

/** Send most advanced main-track piece to nest and end the turn (after UI flash). */
export function applyDoublesPenalty(state: GameState): GameState {
  if (!isDoublesPenaltyPending(state)) return state
  const playerIndex = state.currentPlayer
  const pieceIndex = mostAdvancedMainTrackPiece(state, playerIndex)
  const pieces = clonePieces(state.pieces)
  if (pieceIndex !== null) {
    pieces[playerIndex][pieceIndex] = { kind: 'nest' }
  }
  return {
    ...state,
    pieces,
    consecutiveDoubles: 0,
    remainingDice: [],
    blockadeBreakFrozenPieceIndices: [],
    lastRoll: state.lastRoll,
    phase: 'rolling',
    currentPlayer: nextPlayerIndex(state),
  }
}

function nextUnfinishedPlayer(state: GameState, from: number): number {
  const n = state.seats.length
  let next = (from + 1) % n
  for (let i = 0; i < n; i++) {
    if (!hasWon(state, next)) return next
    next = (next + 1) % n
  }
  return next
}

function nextPlayerIndex(state: GameState): number {
  if (state.endCondition === 'untilOneLeft') {
    return nextUnfinishedPlayer(state, state.currentPlayer)
  }
  return (state.currentPlayer + 1) % state.seats.length
}

/** Current player just completed all pieces - end match or skip them. */
function afterPlayerFinished(state: GameState): GameState {
  const playerIndex = state.currentPlayer
  const finishOrder = state.finishOrder.includes(playerIndex)
    ? state.finishOrder
    : [...state.finishOrder, playerIndex]
  const next: GameState = {
    ...state,
    finishOrder,
    remainingDice: [],
    blockadeBreakFrozenPieceIndices: [],
  }

  if (next.endCondition === 'firstWins') {
    return { ...next, phase: 'won', winner: playerIndex }
  }

  const unfinished = next.seats
    .map((_, i) => i)
    .filter((i) => !hasWon(next, i))

  if (unfinished.length <= 1) {
    const last = unfinished[0]
    const standings =
      last !== undefined && !finishOrder.includes(last)
        ? [...finishOrder, last]
        : finishOrder
    return {
      ...next,
      finishOrder: standings,
      phase: 'won',
      winner: standings[0] ?? playerIndex,
    }
  }

  return {
    ...next,
    consecutiveDoubles: 0,
    phase: 'rolling',
    currentPlayer: nextUnfinishedPlayer(next, playerIndex),
  }
}

function endMovingTurn(state: GameState, rolledDoubles: boolean): GameState {
  if (hasWon(state, state.currentPlayer)) {
    return afterPlayerFinished(state)
  }

  if (rolledDoubles) {
    return {
      ...state,
      remainingDice: [],
      blockadeBreakFrozenPieceIndices: [],
      phase: 'rolling',
      // same currentPlayer - extra turn
    }
  }

  return {
    ...state,
    remainingDice: [],
    blockadeBreakFrozenPieceIndices: [],
    consecutiveDoubles: 0,
    phase: 'rolling',
    currentPlayer: nextPlayerIndex(state),
  }
}

function applyPieceLanding(
  state: GameState,
  move: LegalMove,
  opts: { spendDie: boolean },
): GameState {
  const pieces = clonePieces(state.pieces)
  if (move.captures) {
    pieces[move.captures.playerIndex][move.captures.pieceIndex] = {
      kind: 'nest',
    }
  }
  pieces[move.playerIndex][move.pieceIndex] = { ...move.to }

  let remainingDice = state.remainingDice
  if (opts.spendDie && move.dieIndices.length > 0) {
    const spend = new Set(move.dieIndices)
    remainingDice = state.remainingDice.filter((_, i) => !spend.has(i))
  }

  // Capture / finish bonuses become selectable values (any own piece).
  if (move.captures) {
    remainingDice = [...remainingDice, CAPTURE_BONUS]
  }
  if (move.to.kind === 'finished') {
    remainingDice = [...remainingDice, FINISH_BONUS]
  }

  return {
    ...state,
    pieces,
    remainingDice,
  }
}

function applyMove(state: GameState, move: LegalMove): GameState {
  if (state.phase !== 'moving') return state
  if (move.playerIndex !== state.currentPlayer) return state

  // Rebind to the engine's LegalMove so callers cannot forge `to` / `captures`.
  const matched = listLegalMoves(state).find(
    (m) =>
      m.pieceIndex === move.pieceIndex &&
      m.value === move.value &&
      sameDieIndices(m.dieIndices, move.dieIndices),
  )
  if (!matched) return state

  // Forced doubles break: freeze partners left on the square for this moving phase.
  const freezePartners = hasForcedBlockadeBreak(state)
    ? partnerPieceIndicesOnSameTrack(
        state,
        matched.playerIndex,
        matched.pieceIndex,
      )
    : []

  let next = applyPieceLanding(state, matched, { spendDie: true })
  if (freezePartners.length > 0) {
    next = {
      ...next,
      blockadeBreakFrozenPieceIndices: [
        ...new Set([
          ...next.blockadeBreakFrozenPieceIndices,
          ...freezePartners,
        ]),
      ],
    }
  }
  next = discardUnplayableBonuses(next)

  if (hasWon(next, next.currentPlayer)) {
    return afterPlayerFinished(next)
  }

  const stillLegal = listLegalMoves({ ...next, phase: 'moving' })
  if (next.remainingDice.length === 0 || stillLegal.length === 0) {
    const doubles = next.lastRoll ? isDoubles(next.lastRoll) : false
    return endMovingTurn(next, doubles)
  }

  return { ...next, phase: 'moving' }
}

function rollDice(state: GameState, roll?: [number, number]): GameState {
  if (state.phase !== 'rolling' || state.winner !== null) return state

  const lastRoll = rollTwoDice(roll)
  const doubles = isDoubles(lastRoll)
  let consecutiveDoubles = doubles
    ? state.consecutiveDoubles + 1
    : 0

  let next: GameState = {
    ...state,
    lastRoll,
    remainingDice: [...lastRoll],
    consecutiveDoubles,
    blockadeBreakFrozenPieceIndices: [],
    phase: 'moving',
  }

  // Leave penalty pending for App (badge flash → nest); do not advance yet.
  if (doubles && consecutiveDoubles >= MAX_CONSECUTIVE_DOUBLES) {
    return { ...next, remainingDice: [] }
  }

  const legal = listLegalMoves(next)
  if (legal.length === 0) {
    return endMovingTurn(next, doubles)
  }

  return next
}

export const regularRules: RuleSet = {
  id: 'regular',
  label: 'Classic',
  createInitialState,
  rollDice,
  listLegalMoves,
  applyMove,
  hasWon,
}
