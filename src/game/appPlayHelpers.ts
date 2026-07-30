import { firstPlayableVisual } from './playableOrder'
import { getRules } from './rules'
import type { GameState, LegalMove } from './types'

const rules = getRules('regular')

/** Survive tab discard/remount so we do not re-play the roll cue. */
const YOUR_TURN_ANNOUNCED_KEY = 'parcheesi:yourTurnAnnounced'

export function yourTurnFingerprint(game: GameState): string {
  return [
    game.currentPlayer,
    game.consecutiveDoubles,
    game.lastRoll?.[0] ?? '',
    game.lastRoll?.[1] ?? '',
    game.finishOrder.join(','),
  ].join('|')
}

export function clearYourTurnAnnouncement(): void {
  try {
    sessionStorage.removeItem(YOUR_TURN_ANNOUNCED_KEY)
  } catch {
    /* private mode / blocked storage */
  }
}

export function wasYourTurnAnnounced(fp: string): boolean {
  try {
    return sessionStorage.getItem(YOUR_TURN_ANNOUNCED_KEY) === fp
  } catch {
    return false
  }
}

export function markYourTurnAnnounced(fp: string): void {
  try {
    sessionStorage.setItem(YOUR_TURN_ANNOUNCED_KEY, fp)
  } catch {
    /* private mode / blocked storage */
  }
}

export function posKey(to: LegalMove['to']): string {
  switch (to.kind) {
    case 'nest':
      return 'nest'
    case 'finished':
      return 'finished'
    case 'track':
      return `track:${to.index}`
    case 'home':
      return `home:${to.index}`
  }
}

/** Collapse moves that differ only by which die index (e.g. doubles). */
export function uniqueMoves(moves: LegalMove[]): LegalMove[] {
  const seen = new Map<string, LegalMove>()
  for (const m of moves) {
    const key = `${m.pieceIndex}:${m.value}:${posKey(m.to)}`
    if (!seen.has(key)) seen.set(key, m)
  }
  return [...seen.values()]
}

export function uniqueMovesForPiece(
  state: GameState,
  pieceIndex: number,
): LegalMove[] {
  return uniqueMoves(
    rules.listLegalMoves(state).filter((m) => m.pieceIndex === pieceIndex),
  )
}

export function playablePieceSet(state: GameState): Set<number> {
  return new Set(rules.listLegalMoves(state).map((m) => m.pieceIndex))
}

export function firstPlayablePiece(state: GameState): number | null {
  return firstPlayableVisual(state, playablePieceSet(state))
}

function fromPosKey(
  state: GameState,
  playerIndex: number,
  pieceIndex: number,
): string {
  return posKey(state.pieces[playerIndex][pieceIndex])
}

/**
 * Speedfast auto-apply candidate:
 * - one from+value+to outcome (stack piece preference ignored), or
 * - same origin, all non-capturing spends → largest die.
 * Else null (wait for human).
 */
export function soleUniqueLegalMove(state: GameState): LegalMove | null {
  const seen = new Map<string, LegalMove>()
  for (const m of rules.listLegalMoves(state)) {
    const from = fromPosKey(state, m.playerIndex, m.pieceIndex)
    const key = `${from}:${m.value}:${posKey(m.to)}`
    const prev = seen.get(key)
    if (!prev || m.pieceIndex < prev.pieceIndex) seen.set(key, m)
  }
  const collapsed = [...seen.values()]
  if (collapsed.length === 0) return null
  if (collapsed.length === 1) return collapsed[0]!

  const fromKeys = new Set(
    collapsed.map((m) => fromPosKey(state, m.playerIndex, m.pieceIndex)),
  )
  if (fromKeys.size !== 1) return null
  if (collapsed.some((m) => m.captures !== null)) return null

  return collapsed.reduce((best, m) => {
    if (m.value > best.value) return m
    if (m.value === best.value && m.pieceIndex < best.pieceIndex) return m
    return best
  })
}
