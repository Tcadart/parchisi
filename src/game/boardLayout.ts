import {
  ARM_LENGTH,
  CENTER_END,
  CENTER_START,
  CENTER_SIZE,
  COLORS,
  GRID,
  MID,
  type PlayerColor,
} from './constants'
import { MIDDLE_SHRINK_MAX } from './boardSettings'
import type { HomeSeat } from './homeSeats'
import { HOME_SEATS } from './homeSeats'

/**
 * At shrink 100 the goal square is 1/CENTER_SIZE of its default span
 * (one center-band cell at the 0 layout).
 */
const MIDDLE_SHRINK_SPAN_FACTOR = 1 - 1 / CENTER_SIZE

export type Cell = { col: number; row: number }

const LAST = GRID - 1

/** One visual third of the board (nest | path | nest). */
export const VISUAL_THIRD = 1

/** Full board in visual units (3 equal thirds). */
export const VISUAL_SIZE = VISUAL_THIRD * 3

/** Display track number (1–68) → grid cell. */
export const TRACK_CELLS: Cell[] = (() => {
  const cells: Cell[] = new Array(68)
  // Bottom arm, right col: 1–8 (outer → inner)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[i] = { col: MID + 1, row: LAST - i }
  }
  // Right arm, bottom row: 9–16 (inner → outer)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[ARM_LENGTH + i] = { col: CENTER_END + 1 + i, row: MID + 1 }
  }
  // Right arm outer middle: 17
  cells[16] = { col: LAST, row: MID }
  // Right arm, top row: 18–25 (outer → inner)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[17 + i] = { col: LAST - i, row: MID - 1 }
  }
  // Top arm, right col: 26–33 (inner → outer)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[25 + i] = { col: MID + 1, row: CENTER_START - 1 - i }
  }
  // Top arm outer middle: 34
  cells[33] = { col: MID, row: 0 }
  // Top arm, left col: 35–42 (outer → inner)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[34 + i] = { col: MID - 1, row: i }
  }
  // Left arm, top row: 43–50 (inner → outer)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[42 + i] = { col: CENTER_START - 1 - i, row: MID - 1 }
  }
  // Left arm outer middle: 51
  cells[50] = { col: 0, row: MID }
  // Left arm, bottom row: 52–59 (outer → inner)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[51 + i] = { col: i, row: MID + 1 }
  }
  // Bottom arm, left col: 60–67 (inner → outer)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[59 + i] = { col: MID - 1, row: CENTER_END + 1 + i }
  }
  // Bottom arm outer middle: 68
  cells[67] = { col: MID, row: LAST }
  return cells
})()

/** Nest-exit / start squares by seat (display numbers). */
export const START_SQUARES: Record<HomeSeat, number> = {
  se: 5,
  ne: 22,
  nw: 39,
  sw: 56,
}

/** Protection / safe track cells (physical indices). At default shift: 8, 13, 25, 30, 42, 47, 59, 64. */
export const SAFE_SQUARES = [12, 17, 29, 34, 46, 51, 63, 68] as const

/** Stroke-only rings (visual match to reference). */
export const RING_SQUARES = [8, 25, 42, 59] as const

export function isCrossCell(col: number, row: number): boolean {
  return (
    (col >= CENTER_START && col <= CENTER_END) ||
    (row >= CENTER_START && row <= CENTER_END)
  )
}

export function isCenterCell(col: number, row: number): boolean {
  return (
    col >= CENTER_START &&
    col <= CENTER_END &&
    row >= CENTER_START &&
    row <= CENTER_END
  )
}

/** Home stretch cells toward center (7 each), excluding the outer safe. */
export function homeStretch(seat: HomeSeat): Cell[] {
  switch (seat) {
    case 'nw':
      return Array.from({ length: 7 }, (_, i) => ({ col: MID, row: 1 + i }))
    case 'ne':
      return Array.from({ length: 7 }, (_, i) => ({
        col: LAST - 1 - i,
        row: MID,
      }))
    case 'se':
      return Array.from({ length: 7 }, (_, i) => ({
        col: MID,
        row: LAST - 1 - i,
      }))
    case 'sw':
      return Array.from({ length: 7 }, (_, i) => ({ col: 1 + i, row: MID }))
  }
}

/** Nest center in the middle of each visual nest third. */
export const NEST_CENTERS: Record<HomeSeat, { col: number; row: number }> = {
  nw: { col: VISUAL_THIRD / 2, row: VISUAL_THIRD / 2 },
  ne: { col: VISUAL_THIRD * 2.5, row: VISUAL_THIRD / 2 },
  se: { col: VISUAL_THIRD * 2.5, row: VISUAL_THIRD * 2.5 },
  sw: { col: VISUAL_THIRD / 2, row: VISUAL_THIRD * 2.5 },
}

/** Top-left corner of each nest yard (visual units). */
export const NEST_ORIGINS: Record<HomeSeat, { x: number; y: number }> = {
  nw: { x: 0, y: 0 },
  ne: { x: VISUAL_THIRD * 2, y: 0 },
  se: { x: VISUAL_THIRD * 2, y: VISUAL_THIRD * 2 },
  sw: { x: 0, y: VISUAL_THIRD * 2 },
}

export const NEST_COLOR: Record<PlayerColor, string> = {
  red: COLORS.red,
  blue: COLORS.blue,
  yellow: COLORS.yellow,
  green: COLORS.green,
}

/** Mix a hex color toward white for nest yard backgrounds. */
export function lightenHex(hex: string, amount = 0.62): string {
  const raw = hex.replace('#', '')
  const n =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw
  const mix = (channel: number) =>
    Math.round(channel + (255 - channel) * amount)
  const r = mix(parseInt(n.slice(0, 2), 16))
  const g = mix(parseInt(n.slice(2, 4), 16))
  const b = mix(parseInt(n.slice(4, 6), 16))
  return `rgb(${r} ${g} ${b})`
}

export function nestBackground(color: PlayerColor): string {
  return lightenHex(NEST_COLOR[color])
}

/** Visual span of the center goal band for a given middle-shrink setting. */
export function middleBandSpan(middleShrink = 0): number {
  const t = Math.min(MIDDLE_SHRINK_MAX, Math.max(0, middleShrink)) / MIDDLE_SHRINK_MAX
  return VISUAL_THIRD * (1 - MIDDLE_SHRINK_SPAN_FACTOR * t)
}

/** Visual span of each outer nest/arm band (grows as the middle shrinks). */
export function outerBandSpan(middleShrink = 0): number {
  return (VISUAL_SIZE - middleBandSpan(middleShrink)) / 2
}

/** Goal triangle SVG points for the (possibly shrunk) center square. */
export function goalTrianglePoints(
  seat: HomeSeat,
  middleShrink = 0,
): string {
  const o = outerBandSpan(middleShrink)
  const s = middleBandSpan(middleShrink)
  const mid = o + s / 2
  const goal = `${mid},${mid}`
  switch (seat) {
    case 'nw':
      return `${o},${o} ${o + s},${o} ${goal}`
    case 'ne':
      return `${o + s},${o} ${o + s},${o + s} ${goal}`
    case 'se':
      return `${o + s},${o + s} ${o},${o + s} ${goal}`
    case 'sw':
      return `${o},${o + s} ${o},${o} ${goal}`
  }
}

export { HOME_SEATS }

/**
 * Map logical grid indices onto the visual board.
 *
 * Cross thickness (center cols/rows) stays VISUAL_THIRD so arms stick to homes
 * and never change width (vertical) / height (horizontal). Outer bands grow
 * toward the shrunk goal so arm length fills the gap — overlap at elbows is OK
 * for now (merge later).
 */
function axisSpan(
  index: number,
  middleShrink = 0,
): { origin: number; count: number; local: number; span: number } {
  const goal = middleBandSpan(middleShrink)
  const outer = outerBandSpan(middleShrink)
  if (index < CENTER_START) {
    return { origin: 0, count: ARM_LENGTH, local: index, span: outer }
  }
  if (index > CENTER_END) {
    return {
      origin: outer + goal,
      count: ARM_LENGTH,
      local: index - CENTER_END - 1,
      span: outer,
    }
  }
  // Fixed cross thickness — abut homes; independent of goal shrink.
  return {
    origin: VISUAL_THIRD,
    count: CENTER_SIZE,
    local: index - CENTER_START,
    span: VISUAL_THIRD,
  }
}

export type CellRect = { x: number; y: number; w: number; h: number }

export function cellRect(
  col: number,
  row: number,
  middleShrink = 0,
): CellRect {
  const xSpan = axisSpan(col, middleShrink)
  const ySpan = axisSpan(row, middleShrink)
  const w = xSpan.span / xSpan.count
  const h = ySpan.span / ySpan.count
  return {
    x: xSpan.origin + xSpan.local * w,
    y: ySpan.origin + ySpan.local * h,
    w,
    h,
  }
}

export function cellCenter(
  col: number,
  row: number,
  middleShrink = 0,
): { x: number; y: number } {
  const { x, y, w, h } = cellRect(col, row, middleShrink)
  return { x: x + w / 2, y: y + h / 2 }
}

/** Label rotation (degrees) so numbers read upright relative to each arm. */
export function trackLabelAngle(n: number): number {
  if (n >= 1 && n <= 8) return 0
  if (n >= 9 && n <= 25) return -90
  if (n >= 26 && n <= 42) return 180
  if (n >= 43 && n <= 59) return 90
  return 0 // 60–68
}

export { GRID, ARM_LENGTH, CENTER_START, CENTER_END, CENTER_SIZE, MID }
