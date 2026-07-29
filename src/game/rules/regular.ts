import { SAFE_SQUARES, START_SQUARES } from '../boardLayout'
import { TRACK_LENGTH } from '../constants'
import { isDoubles, rollTwoDice } from '../dice'
import type { HomeSeat } from '../homeSeats'
import type { GameState, LegalMove, PiecePos } from '../types'
import type { RuleSet } from './types'

export const PIECES_PER_PLAYER = 4
export const HOME_LENGTH = 7
export const NEST_EXIT_VALUE = 5
export const CAPTURE_BONUS = 20
export const MAX_CONSECUTIVE_DOUBLES = 3

/** Track cell (display 1–68) where that seat turns into the home corridor. */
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

function createInitialState(seats: HomeSeat[]): GameState {
  if (seats.length < 2 || seats.length > 4) {
    throw new Error('Regular variant needs 2–4 players')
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

/** Two same-color pieces on one track/home cell. */
function isBlockadeAt(state: GameState, pos: PiecePos): boolean {
  if (pos.kind !== 'track' && pos.kind !== 'home') return false
  const here = occupantsAt(state, pos)
  if (here.length < 2) return false
  const first = here[0].playerIndex
  return here.every((o) => o.playerIndex === first) && here.length >= 2
}

/**
 * Walk `steps` forward for `seat`. Returns null if blocked / overshoot.
 * Does not resolve capture occupancy (caller checks landing).
 */
function pathAfterSteps(
  state: GameState,
  seat: HomeSeat,
  from: PiecePos,
  steps: number,
  mover: { playerIndex: number; pieceIndex: number },
): PiecePos | null {
  if (steps <= 0) return null

  let pos: PiecePos = { ...from }
  const exitIdx = trackIndexFromDisplay(EXIT_SQUARES[seat])

  for (let s = 0; s < steps; s++) {
    const next = stepOnce(pos, exitIdx)
    if (!next) return null
    // Nobody may pass or land on a blockade.
    if (isBlockadeAt(state, next)) return null
    pos = next
  }

  // At most one own piece per home cell.
  if (pos.kind === 'home') {
    const own = occupantsAt(state, pos, mover).filter(
      (o) => o.playerIndex === mover.playerIndex,
    )
    if (own.length > 0) return null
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

function movesForPieceValue(
  state: GameState,
  playerIndex: number,
  pieceIndex: number,
  value: number,
  dieIndex: number | null,
): LegalMove | null {
  const seat = state.seats[playerIndex]
  const from = state.pieces[playerIndex][pieceIndex]
  const mover = { playerIndex, pieceIndex }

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
      dieIndex,
      to,
      captures,
    }
  }

  const to = pathAfterSteps(state, seat, from, value, mover)
  if (!to) return null

  if (to.kind === 'track') {
    const here = occupantsAt(state, to, mover)
    const opponents = here.filter((o) => o.playerIndex !== playerIndex)
    if (opponents.length >= 2) return null
    if (isBlockadeAt(state, to)) return null
  }

  return {
    playerIndex,
    pieceIndex,
    value,
    dieIndex,
    to,
    captures: captureOnLanding(state, playerIndex, to),
  }
}

function listLegalMoves(state: GameState): LegalMove[] {
  if (state.phase !== 'moving') return []
  const playerIndex = state.currentPlayer
  const moves: LegalMove[] = []
  const seen = new Set<string>()

  state.remainingDice.forEach((value, dieIndex) => {
    for (let pieceIndex = 0; pieceIndex < PIECES_PER_PLAYER; pieceIndex++) {
      const move = movesForPieceValue(
        state,
        playerIndex,
        pieceIndex,
        value,
        dieIndex,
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

/** First piece on the main track (not nest / home / finished), else null. */
function firstMainTrackPiece(
  state: GameState,
  playerIndex: number,
): number | null {
  const pieces = state.pieces[playerIndex]
  for (let i = 0; i < pieces.length; i++) {
    if (pieces[i].kind === 'track') return i
  }
  return null
}

function applyDoublesPenalty(state: GameState): GameState {
  const playerIndex = state.currentPlayer
  const pieceIndex = firstMainTrackPiece(state, playerIndex)
  const pieces = clonePieces(state.pieces)
  if (pieceIndex !== null) {
    pieces[playerIndex][pieceIndex] = { kind: 'nest' }
  }
  return {
    ...state,
    pieces,
    consecutiveDoubles: 0,
    remainingDice: [],
    lastRoll: state.lastRoll,
    phase: 'rolling',
    currentPlayer: nextPlayerIndex(state),
  }
}

function nextPlayerIndex(state: GameState): number {
  return (state.currentPlayer + 1) % state.seats.length
}

function endMovingTurn(state: GameState, rolledDoubles: boolean): GameState {
  if (hasWon(state, state.currentPlayer)) {
    return {
      ...state,
      remainingDice: [],
      phase: 'won',
      winner: state.currentPlayer,
    }
  }

  if (rolledDoubles) {
    return {
      ...state,
      remainingDice: [],
      phase: 'rolling',
      // same currentPlayer — extra turn
    }
  }

  return {
    ...state,
    remainingDice: [],
    consecutiveDoubles: 0,
    phase: 'rolling',
    currentPlayer: nextPlayerIndex(state),
  }
}

/**
 * After a capture: try +CAPTURE_BONUS on the capturing piece immediately.
 * If not legal, the bonus is lost (not kept as an extra die).
 * Further captures from the bonus may chain the same way.
 */
function applyCaptureBonusOrLose(
  state: GameState,
  playerIndex: number,
  pieceIndex: number,
): GameState {
  const bonusMove = movesForPieceValue(
    state,
    playerIndex,
    pieceIndex,
    CAPTURE_BONUS,
    null,
  )
  if (!bonusMove) return state
  let next = applyPieceLanding(state, bonusMove, { spendDie: false })
  if (bonusMove.captures) {
    next = applyCaptureBonusOrLose(next, playerIndex, pieceIndex)
  }
  return next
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
  if (opts.spendDie && move.dieIndex !== null) {
    remainingDice = state.remainingDice.filter((_, i) => i !== move.dieIndex)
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

  const legal = listLegalMoves(state).some(
    (m) =>
      m.pieceIndex === move.pieceIndex &&
      m.dieIndex === move.dieIndex &&
      m.value === move.value,
  )
  if (!legal) return state

  let next = applyPieceLanding(state, move, { spendDie: true })

  if (move.captures) {
    next = applyCaptureBonusOrLose(next, move.playerIndex, move.pieceIndex)
  }

  if (hasWon(next, next.currentPlayer)) {
    return {
      ...next,
      remainingDice: [],
      phase: 'won',
      winner: next.currentPlayer,
    }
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
    phase: 'moving',
  }

  if (doubles && consecutiveDoubles >= MAX_CONSECUTIVE_DOUBLES) {
    return applyDoublesPenalty(next)
  }

  const legal = listLegalMoves(next)
  if (legal.length === 0) {
    return endMovingTurn(next, doubles)
  }

  return next
}

export const regularRules: RuleSet = {
  id: 'regular',
  label: 'Regular',
  createInitialState,
  rollDice,
  listLegalMoves,
  applyMove,
  hasWon,
}
