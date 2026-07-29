import {
  NEST_ORIGINS,
  TRACK_CELLS,
  VISUAL_THIRD,
  cellCenter,
  homeStretch,
  middleBandSpan,
  outerBandSpan,
} from './boardLayout'
import { ARM_LENGTH } from './constants'
import type { HomeSeat } from './homeSeats'
import type { PiecePos } from './types'

/** Narrow track-case size; pieces fit in one case. */
export const CASE_SIZE = VISUAL_THIRD / ARM_LENGTH
export const PIECE_R = CASE_SIZE * 0.42
const COIN_INSET = VISUAL_THIRD * 0.28
const STACK_OFFSET = CASE_SIZE * 0.18

/** Local 2×2 nest slot centers (relative to nest origin). */
export const NEST_SLOT_LOCAL: { x: number; y: number }[] = [
  { x: COIN_INSET, y: COIN_INSET },
  { x: VISUAL_THIRD - COIN_INSET, y: COIN_INSET },
  { x: COIN_INSET, y: VISUAL_THIRD - COIN_INSET },
  { x: VISUAL_THIRD - COIN_INSET, y: VISUAL_THIRD - COIN_INSET },
]

/** Seats in turn order for a 2–4 player game (clockwise from se). */
export function seatsForPlayerCount(count: 2 | 3 | 4): HomeSeat[] {
  if (count === 2) return ['se', 'nw']
  if (count === 3) return ['se', 'ne', 'nw']
  return ['se', 'ne', 'nw', 'sw']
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
 * SVG center for a piece. `stackIndex` / `stackCount` nudge stacked pieces
 * on the same track/home cell.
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

  switch (pos.kind) {
    case 'nest': {
      const origin = NEST_ORIGINS[seat]
      const slot = NEST_SLOT_LOCAL[pieceIndex] ?? NEST_SLOT_LOCAL[0]
      base = { x: origin.x + slot.x, y: origin.y + slot.y }
      break
    }
    case 'track': {
      const cell = TRACK_CELLS[pos.index]
      base = cellCenter(cell.col, cell.row, middleShrink)
      break
    }
    case 'home': {
      const cell = homeStretch(seat)[pos.index]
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

  if (stackCount > 1 && (pos.kind === 'track' || pos.kind === 'home')) {
    const dx = (stackIndex - (stackCount - 1) / 2) * STACK_OFFSET
    return { x: base.x + dx, y: base.y - dx * 0.35 }
  }

  return base
}
