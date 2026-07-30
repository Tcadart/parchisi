import {
  NEST_ORIGINS,
  TRACK_CELLS,
  VISUAL_THIRD,
  cellCenter,
  homeStretch,
  middleBandSpan,
  outerBandSpan,
} from './boardLayout'
import { ARM_LENGTH, CENTER_END, CENTER_START, MID } from './constants'
import type { HomeSeat } from './homeSeats'
import type { PiecePos } from './types'

/** Stable key for pieces sharing a track/home cell (nest/finished → null). */
export function occupancyKey(pos: PiecePos, seat: HomeSeat): string | null {
  if (pos.kind === 'track') return `track:${pos.index}`
  if (pos.kind === 'home') return `home:${seat}:${pos.index}`
  return null
}

/** Stack slot for a piece among peers on the same cell in `pieces`. */
export function stackPlacement(
  pieces: PiecePos[][],
  seats: HomeSeat[],
  playerIndex: number,
  pieceIndex: number,
): { stackIndex: number; stackCount: number } {
  const seat = seats[playerIndex]!
  const pos = pieces[playerIndex]![pieceIndex]!
  const key = occupancyKey(pos, seat)
  if (!key) return { stackIndex: 0, stackCount: 1 }

  let stackIndex = 0
  let stackCount = 0
  for (let p = 0; p < pieces.length; p++) {
    const s = seats[p]!
    for (let i = 0; i < pieces[p]!.length; i++) {
      if (occupancyKey(pieces[p]![i]!, s) !== key) continue
      if (p === playerIndex && i === pieceIndex) stackIndex = stackCount
      stackCount++
    }
  }
  return { stackIndex, stackCount: Math.max(1, stackCount) }
}

/** Narrow track-case size; pieces fit in one case. */
export const CASE_SIZE = VISUAL_THIRD / ARM_LENGTH
export const PIECE_R = CASE_SIZE * 0.42
/** Expanded tap/click radius; wider than the token for mobile. */
export const PIECE_HIT_R = PIECE_R * 2.5
/** Neness Mode: even larger selection radius for bigger fingers. */
export const PIECE_HIT_R_EASY = PIECE_R * 4
const COIN_INSET = VISUAL_THIRD * 0.28
/**
 * Gap between centers when 2+ pieces share a cell (blockade).
 * ≈ 2× outer token radius so tokens sit side by side with a hairline gap.
 */
const STACK_OFFSET = PIECE_R * 2.25
/** Inset from the inner cell edge for case numbers. */
export const CASE_LABEL_EDGE_PAD = 0.1

/** Offset axis across the corridor (perpendicular to travel). */
function stackAxis(col: number, row: number): 'x' | 'y' {
  const inCenterCol = col >= CENTER_START && col <= CENTER_END
  const inCenterRow = row >= CENTER_START && row <= CENTER_END
  // Horizontal arm: path runs along X → place pieces along Y.
  if (inCenterRow && !inCenterCol) return 'y'
  // Vertical arm (and home corridors on MID): path along Y → place along X.
  return 'x'
}

/**
 * Delta toward the board center, along the corridor’s inward axis so labels
 * on the same lane stay aligned. Arm tips on MID fall back to along-arm.
 */
export function towardBoardCenter(
  col: number,
  row: number,
  amount: number,
): { x: number; y: number } {
  const dx = Math.sign(MID - col)
  const dy = Math.sign(MID - row)
  if (stackAxis(col, row) === 'y') {
    if (dy !== 0) return { x: 0, y: dy * amount }
    return { x: dx * amount, y: 0 }
  }
  if (dx !== 0) return { x: dx * amount, y: 0 }
  return { x: 0, y: dy * amount }
}

/** Local 2×2 nest slot centers (relative to nest origin). */
export const NEST_SLOT_LOCAL: { x: number; y: number }[] = [
  { x: COIN_INSET, y: COIN_INSET },
  { x: VISUAL_THIRD - COIN_INSET, y: COIN_INSET },
  { x: COIN_INSET, y: VISUAL_THIRD - COIN_INSET },
  { x: VISUAL_THIRD - COIN_INSET, y: VISUAL_THIRD - COIN_INSET },
]

/** Seats in turn order for a 2-4 player game (clockwise from sw / bottom-left). */
export function seatsForPlayerCount(count: 2 | 3 | 4): HomeSeat[] {
  if (count === 2) return ['sw', 'ne']
  if (count === 3) return ['sw', 'se', 'ne']
  return ['sw', 'se', 'ne', 'nw']
}

function goalCentroid(seat: HomeSeat, middleShrink: number): { x: number; y: number } {
  const o = outerBandSpan(middleShrink)
  const s = middleBandSpan(middleShrink)
  const mid = o + s / 2
  // Average of triangle corners (two on the outer edge of the goal square + center).
  switch (seat) {
    case 'nw':
      return { x: (o + o + s + mid) / 3, y: (o + o + mid) / 3 }
    case 'ne':
      return { x: (o + s + o + s + mid) / 3, y: (o + o + s + mid) / 3 }
    case 'se':
      return { x: (o + s + o + mid) / 3, y: (o + s + o + s + mid) / 3 }
    case 'sw':
      return { x: (o + o + mid) / 3, y: (o + s + o + mid) / 3 }
  }
}

/**
 * SVG center for a piece. `stackIndex` / `stackCount` place shared-cell pieces
 * side by side across the corridor (X on vertical arms, Y on horizontal).
 */
export function pieceCenter(
  pos: PiecePos,
  seat: HomeSeat,
  pieceIndex: number,
  middleShrink = 0,
  stackIndex = 0,
  stackCount = 1,
): { x: number; y: number } {
  let base: { x: number; y: number }
  let cell: { col: number; row: number } | null = null

  switch (pos.kind) {
    case 'nest': {
      const origin = NEST_ORIGINS[seat]
      const slot = NEST_SLOT_LOCAL[pieceIndex] ?? NEST_SLOT_LOCAL[0]
      base = { x: origin.x + slot.x, y: origin.y + slot.y }
      break
    }
    case 'track': {
      cell = TRACK_CELLS[pos.index]
      base = cellCenter(cell.col, cell.row, middleShrink)
      break
    }
    case 'home': {
      cell = homeStretch(seat)[pos.index]
      base = cellCenter(cell.col, cell.row, middleShrink)
      break
    }
    case 'finished': {
      base = goalCentroid(seat, middleShrink)
      // Fan finished pieces slightly within the goal triangle.
      const angle = (pieceIndex / 4) * Math.PI * 2 - Math.PI / 2
      const r = CASE_SIZE * 0.35
      base = {
        x: base.x + Math.cos(angle) * r,
        y: base.y + Math.sin(angle) * r,
      }
      break
    }
  }

  if (stackCount > 1 && cell) {
    const delta = (stackIndex - (stackCount - 1) / 2) * STACK_OFFSET
    if (stackAxis(cell.col, cell.row) === 'y') {
      return { x: base.x, y: base.y + delta }
    }
    return { x: base.x + delta, y: base.y }
  }

  // Single piece: centered on the cell.
  return base
}
