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
