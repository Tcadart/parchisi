import { ARM_LENGTH, COLORS, type PlayerColor } from '../game/constants'
import {
  GRID,
  HOME_SEATS,
  NEST_COLOR,
  NEST_ORIGINS,
  SAFE_SQUARES,
  START_SQUARES,
  TRACK_CELLS,
  VISUAL_SIZE,
  VISUAL_THIRD,
  cellCenter,
  cellPolygon,
  cellRect,
  goalTrianglePoints,
  homeStretch,
  isCenterCell,
  isCrossCell,
  nestBackground,
  trackLabelAngle,
} from '../game/boardLayout'
import type { CaseNumberMode } from '../game/boardSettings'
import { shiftedCaseNumber } from '../game/boardSettings'
import { seatColorsForCombo, type HomeSeat } from '../game/homeSeats'

const FRAME_PAD = 0.04
const VIEW = VISUAL_SIZE + FRAME_PAD * 2
const STROKE = 0.006
/** Narrow track-case size (arm cells); nest coins should fit in one case. */
const CASE_SIZE = VISUAL_THIRD / ARM_LENGTH
/** Nest coin radius — fits inside a single track case. */
const COIN_R = CASE_SIZE * 0.42
/** Inset from nest edge to coin centers (2×2 grid). */
const COIN_INSET = VISUAL_THIRD * 0.28

function cellKey(col: number, row: number) {
  return `${col},${row}`
}

/** Five-point star polygon points centered in a cell. */
function starPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
): string {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    pts.push(`${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`)
  }
  return pts.join(' ')
}

function Nest({
  seat,
  color,
}: {
  seat: HomeSeat
  color: PlayerColor
}) {
  const { x, y } = NEST_ORIGINS[seat]
  const fill = NEST_COLOR[color]
  const bg = nestBackground(color)
  const coinCenters = [
    { cx: COIN_INSET, cy: COIN_INSET },
    { cx: VISUAL_THIRD - COIN_INSET, cy: COIN_INSET },
    { cx: COIN_INSET, cy: VISUAL_THIRD - COIN_INSET },
    { cx: VISUAL_THIRD - COIN_INSET, cy: VISUAL_THIRD - COIN_INSET },
  ]

  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x={0}
        y={0}
        width={VISUAL_THIRD}
        height={VISUAL_THIRD}
        fill={bg}
        stroke={COLORS.ink}
        strokeWidth={STROKE}
      />
      {coinCenters.map(({ cx, cy }, i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={COIN_R}
          fill={fill}
          stroke={COLORS.ink}
          strokeWidth={STROKE}
        />
      ))}
    </g>
  )
}

type Props = {
  caseNumbers?: CaseNumberMode
  /** Display number on physical cell 1 (1–68). */
  caseNumberShift?: number
  /** Home color permutation (1–24); 1 is default. */
  homeColorCombo?: number
  /** Shrink center goal square (0 = default, 100 = max). */
  middleShrink?: number
}

export default function Board({
  caseNumbers = 'normal',
  caseNumberShift = 1,
  homeColorCombo = 1,
  middleShrink = 0,
}: Props) {
  const seatColors = seatColorsForCombo(homeColorCombo)

  const startByCell = new Map<string, PlayerColor>()
  for (const seat of HOME_SEATS) {
    const color = seatColors[seat]
    const cell = TRACK_CELLS[START_SQUARES[seat] - 1]
    startByCell.set(cellKey(cell.col, cell.row), color)
  }

  const homeFill = new Map<string, string>()
  for (const seat of HOME_SEATS) {
    const fill = NEST_COLOR[seatColors[seat]]
    for (const cell of homeStretch(seat)) {
      homeFill.set(cellKey(cell.col, cell.row), fill)
    }
  }

  const safeSet = new Set<number>(SAFE_SQUARES)
  const safeCellKeys = new Set(
    SAFE_SQUARES.map((n) => {
      const cell = TRACK_CELLS[n - 1]
      return cellKey(cell.col, cell.row)
    }),
  )

  const crossCells: { col: number; row: number }[] = []
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      if (isCrossCell(col, row) && !isCenterCell(col, row)) {
        crossCells.push({ col, row })
      }
    }
  }

  const rect = (col: number, row: number) => cellRect(col, row, middleShrink)
  const center = (col: number, row: number) =>
    cellCenter(col, row, middleShrink)
  const poly = (col: number, row: number) =>
    cellPolygon(col, row, middleShrink)

  return (
    <svg
      className="board-svg"
      viewBox={`${-FRAME_PAD} ${-FRAME_PAD} ${VIEW} ${VIEW}`}
      role="img"
      aria-label="Parchís board"
    >
      <rect
        x={-FRAME_PAD}
        y={-FRAME_PAD}
        width={VIEW}
        height={VIEW}
        fill={COLORS.border}
      />
      <rect
        x={0}
        y={0}
        width={VISUAL_SIZE}
        height={VISUAL_SIZE}
        fill={COLORS.board}
      />

      {HOME_SEATS.map((seat) => (
        <Nest key={seat} seat={seat} color={seatColors[seat]} />
      ))}

      {crossCells.map(({ col, row }) => {
        const key = cellKey(col, row)
        const points = poly(col, row)
        if (!points) return null
        const startColor = startByCell.get(key)
        const fill = startColor
          ? NEST_COLOR[startColor]
          : safeCellKeys.has(key)
            ? COLORS.safe
            : (homeFill.get(key) ?? COLORS.board)
        return (
          <polygon
            key={key}
            points={points}
            fill={fill}
            stroke={COLORS.ink}
            strokeWidth={STROKE}
          />
        )
      })}

      {HOME_SEATS.flatMap((seat) =>
        homeStretch(seat)
          .filter((c) => isCenterCell(c.col, c.row))
          .map((c) => {
            const points = poly(c.col, c.row)
            if (!points) return null
            return (
              <polygon
                key={`home-${seat}-${c.col}-${c.row}`}
                points={points}
                fill={NEST_COLOR[seatColors[seat]]}
                stroke={COLORS.ink}
                strokeWidth={STROKE}
              />
            )
          }),
      )}

      {HOME_SEATS.map((seat) => (
        <polygon
          key={`goal-${seat}`}
          points={goalTrianglePoints(seat, middleShrink)}
          fill={NEST_COLOR[seatColors[seat]]}
          stroke={COLORS.ink}
          strokeWidth={STROKE}
        />
      ))}

      {/* Protection stars */}
      {SAFE_SQUARES.map((n) => {
        const cell = TRACK_CELLS[n - 1]
        const { x, y } = center(cell.col, cell.row)
        const { w, h } = rect(cell.col, cell.row)
        const outer = Math.min(w, h) * 0.38
        const inner = outer * 0.42
        return (
          <polygon
            key={`star-${n}`}
            points={starPoints(x, y, outer, inner)}
            fill={COLORS.safeStar}
            stroke={COLORS.ink}
            strokeWidth={STROKE * 0.6}
          />
        )
      })}

      {TRACK_CELLS.map((cell, i) => {
        const physical = i + 1
        if (safeSet.has(physical)) return null
        const n = shiftedCaseNumber(physical, caseNumberShift)
        const angle = caseNumbers === 'multi' ? trackLabelAngle(physical) : 0
        const { x, y } = center(cell.col, cell.row)
        const { w, h } = rect(cell.col, cell.row)
        return (
          <text
            key={`n-${physical}`}
            x={x}
            y={y}
            fill={COLORS.ink}
            fontSize={Math.min(w, h) * 0.45}
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight={700}
            textAnchor="middle"
            dominantBaseline="central"
            transform={`rotate(${angle} ${x} ${y})`}
          >
            {n}
          </text>
        )
      })}
    </svg>
  )
}
