import { useLayoutEffect, useRef, useState } from 'react'
import { COLORS, type PlayerColor } from '../game/constants'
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
  nestPadBackground,
  nestSlotBackground,
  trackLabelAngle,
} from '../game/boardLayout'
import type { CaseNumberMode } from '../game/boardSettings'
import { shiftedCaseNumber } from '../game/boardSettings'
import { seatColorsForCombo, type HomeSeat } from '../game/homeSeats'
import {
  NEST_SLOT_LOCAL,
  PIECE_R,
  CASE_SIZE,
  pieceCenter,
} from '../game/pieceLayout'
import { pathCells } from '../game/rules'
import type { GameState, LegalMove, PiecePos } from '../game/types'
import { pieceKey, usePieceMotion } from './usePieceMotion'

const FRAME_PAD = 0.04
const VIEW = VISUAL_SIZE + FRAME_PAD * 2
const STROKE = 0.006
const NEST_PAD_INSET = VISUAL_THIRD * 0.11
const NEST_PAD_RX = VISUAL_THIRD * 0.14
const NEST_SLOT_R = PIECE_R * 1.22
/** Shared gold rim on all pieces (matches reference tokens). */
const PIECE_RIM = '#E8C84A'
const POPOVER_VIEW_PAD = 8
const POPOVER_COVER_WEIGHT = 800
const POPOVER_SIDES = ['top', 'bottom', 'right', 'left'] as const

type PopoverSide = (typeof POPOVER_SIDES)[number]

type PopoverFit = {
  side: PopoverSide
  shift: number
}

type Point = { x: number; y: number }

function popoverIdealRect(
  side: PopoverSide,
  ax: number,
  ay: number,
  w: number,
  h: number,
  gap: number,
) {
  switch (side) {
    case 'top':
      return { left: ax - w / 2, top: ay - gap - h }
    case 'bottom':
      return { left: ax - w / 2, top: ay + gap }
    case 'left':
      return { left: ax - gap - w, top: ay - h / 2 }
    case 'right':
      return { left: ax + gap, top: ay - h / 2 }
  }
}

function clampPopoverShift(
  side: PopoverSide,
  ideal: { left: number; top: number },
  w: number,
  h: number,
) {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const pad = POPOVER_VIEW_PAD
  if (side === 'top' || side === 'bottom') {
    const clampedLeft = Math.min(
      Math.max(ideal.left, pad),
      Math.max(pad, vw - pad - w),
    )
    return {
      shift: clampedLeft - ideal.left,
      left: clampedLeft,
      top: ideal.top,
    }
  }
  const clampedTop = Math.min(
    Math.max(ideal.top, pad),
    Math.max(pad, vh - pad - h),
  )
  return {
    shift: clampedTop - ideal.top,
    left: ideal.left,
    top: clampedTop,
  }
}

function popoverCoversPoints(
  left: number,
  top: number,
  w: number,
  h: number,
  points: readonly Point[],
  radius: number,
) {
  let covered = 0
  for (const p of points) {
    if (
      p.x >= left - radius &&
      p.x <= left + w + radius &&
      p.y >= top - radius &&
      p.y <= top + h + radius
    ) {
      covered += 1
    }
  }
  return covered
}

function fitDiePopover(
  ax: number,
  ay: number,
  w: number,
  h: number,
  gap: number,
  avoidPoints: readonly Point[] = [],
  avoidRadius = 0,
): PopoverFit {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const pad = POPOVER_VIEW_PAD

  let best: PopoverFit = { side: 'top', shift: 0 }
  let bestScore = Number.POSITIVE_INFINITY

  for (const side of POPOVER_SIDES) {
    const ideal = popoverIdealRect(side, ax, ay, w, h, gap)
    const placed = clampPopoverShift(side, ideal, w, h)
    const overflowX =
      Math.max(0, pad - placed.left) +
      Math.max(0, placed.left + w - (vw - pad))
    const overflowY =
      Math.max(0, pad - placed.top) +
      Math.max(0, placed.top + h - (vh - pad))
    const primary =
      side === 'top' || side === 'bottom' ? overflowY : overflowX
    const secondary =
      side === 'top' || side === 'bottom' ? overflowX : overflowY
    const covered = popoverCoversPoints(
      placed.left,
      placed.top,
      w,
      h,
      avoidPoints,
      avoidRadius,
    )
    const score =
      primary * 1000 + secondary + covered * POPOVER_COVER_WEIGHT
    if (score < bestScore) {
      bestScore = score
      best = { side, shift: placed.shift }
    }
  }

  return best
}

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

/** Simple 3-point crown path centered at origin, sized to piece radius. */
function crownPath(r: number): string {
  const s = r * 0.55
  return [
    `M ${-s} ${s * 0.35}`,
    `L ${-s} ${-s * 0.15}`,
    `L ${-s * 0.45} ${s * 0.2}`,
    `L 0 ${-s * 0.7}`,
    `L ${s * 0.45} ${s * 0.2}`,
    `L ${s} ${-s * 0.15}`,
    `L ${s} ${s * 0.35}`,
    'Z',
  ].join(' ')
}

function NestYard({ seat, color }: { seat: HomeSeat; color: PlayerColor }) {
  const { x, y } = NEST_ORIGINS[seat]
  const pad = VISUAL_THIRD - NEST_PAD_INSET * 2

  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x={0}
        y={0}
        width={VISUAL_THIRD}
        height={VISUAL_THIRD}
        fill={nestBackground(color)}
        stroke={COLORS.ink}
        strokeWidth={STROKE}
      />
      <rect
        x={NEST_PAD_INSET}
        y={NEST_PAD_INSET}
        width={pad}
        height={pad}
        rx={NEST_PAD_RX}
        ry={NEST_PAD_RX}
        fill={nestPadBackground(color)}
      />
      {NEST_SLOT_LOCAL.map((slot, i) => (
        <circle
          key={`slot-${seat}-${i}`}
          cx={slot.x}
          cy={slot.y}
          r={NEST_SLOT_R}
          fill={nestSlotBackground(color)}
        />
      ))}
    </g>
  )
}

function sameVisualSquare(
  a: PiecePos,
  seatA: HomeSeat,
  b: PiecePos,
  seatB: HomeSeat,
): boolean {
  if (a.kind === 'track' && b.kind === 'track') return a.index === b.index
  if (a.kind === 'home' && b.kind === 'home') {
    return seatA === seatB && a.index === b.index
  }
  return false
}

type Props = {
  caseNumbers?: CaseNumberMode
  caseNumberShift?: number
  homeColorCombo?: number
  middleShrink?: number
  game?: GameState | null
  playablePieceIndexes?: ReadonlySet<number>
  playableDieValues?: ReadonlyMap<number, readonly number[]>
  selectedPieceIndex?: number | null
  pickerMoves?: LegalMove[]
  onPieceClick?: (pieceIndex: number) => void
  onPickMove?: (move: LegalMove) => void
  onClearSelection?: () => void
  onPieceAnimChange?: (animating: boolean) => void
}

export default function Board({
  caseNumbers = 'normal',
  caseNumberShift = 1,
  homeColorCombo = 1,
  middleShrink = 0,
  game = null,
  playablePieceIndexes,
  playableDieValues,
  selectedPieceIndex = null,
  pickerMoves = [],
  onPieceClick,
  onPickMove,
  onClearSelection,
  onPieceAnimChange,
}: Props) {
  const seatColors = seatColorsForCombo(homeColorCombo)
  const playable = playablePieceIndexes ?? new Set<number>()
  const dieValues = playableDieValues ?? new Map<number, readonly number[]>()
  const pieceElsRef = useRef(new Map<string, SVGGElement | null>())
  const motion = usePieceMotion(
    game,
    middleShrink,
    onPieceAnimChange,
    pieceElsRef,
  )
  const isAnimating = motion !== null
  const surfaceRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [popoverFit, setPopoverFit] = useState<PopoverFit>({
    side: 'top',
    shift: 0,
  })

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

  type DrawnPiece = {
    playerIndex: number
    pieceIndex: number
    seat: HomeSeat
    color: PlayerColor
    pos: PiecePos
    stackIndex: number
    stackCount: number
  }

  const drawn: DrawnPiece[] = []
  if (game) {
    for (let p = 0; p < game.pieces.length; p++) {
      const seat = game.seats[p]
      const color = seatColors[seat]
      for (let i = 0; i < game.pieces[p].length; i++) {
        const pos = game.pieces[p][i]
        let stackIndex = 0
        let stackCount = 1
        if (pos.kind === 'track' || pos.kind === 'home') {
          const peers: { playerIndex: number; pieceIndex: number }[] = []
          for (let q = 0; q < game.pieces.length; q++) {
            for (let j = 0; j < game.pieces[q].length; j++) {
              if (
                sameVisualSquare(
                  game.pieces[q][j],
                  game.seats[q],
                  pos,
                  seat,
                )
              ) {
                peers.push({ playerIndex: q, pieceIndex: j })
              }
            }
          }
          stackCount = peers.length
          stackIndex = peers.findIndex(
            (x) => x.playerIndex === p && x.pieceIndex === i,
          )
        }
        drawn.push({
          playerIndex: p,
          pieceIndex: i,
          seat,
          color,
          pos,
          stackIndex,
          stackCount,
        })
      }
    }
  }

  const selectedDrawn =
    game && selectedPieceIndex !== null
      ? drawn.find(
          (d) =>
            d.playerIndex === game.currentPlayer &&
            d.pieceIndex === selectedPieceIndex,
        )
      : undefined

  let popoverStyle: {
    left: string
    top: string
    ['--popover-shift']?: string
  } | null = null
  if (
    !isAnimating &&
    selectedDrawn &&
    pickerMoves.length > 0 &&
    onPickMove
  ) {
    const { x, y } = pieceCenter(
      selectedDrawn.pos,
      selectedDrawn.seat,
      selectedDrawn.pieceIndex,
      middleShrink,
      selectedDrawn.stackIndex,
      selectedDrawn.stackCount,
    )
    popoverStyle = {
      left: `${((x + FRAME_PAD) / VIEW) * 100}%`,
      top: `${((y + FRAME_PAD) / VIEW) * 100}%`,
      '--popover-shift': `${popoverFit.shift}px`,
    }
  }

  useLayoutEffect(() => {
    if (!popoverStyle || !selectedDrawn) return

    const update = () => {
      const surface = surfaceRef.current
      const pop = popoverRef.current
      if (!surface || !pop) return

      const s = surface.getBoundingClientRect()
      const boardToScreen = (x: number, y: number): Point => ({
        x: s.left + ((x + FRAME_PAD) / VIEW) * s.width,
        y: s.top + ((y + FRAME_PAD) / VIEW) * s.height,
      })
      const ax = s.left + (parseFloat(popoverStyle.left) / 100) * s.width
      const ay = s.top + (parseFloat(popoverStyle.top) / 100) * s.height
      const cs = getComputedStyle(pop)
      const fontSize = parseFloat(cs.fontSize) || 16
      const arrowRem = parseFloat(cs.getPropertyValue('--popover-arrow')) || 0.65
      const gapPx = (arrowRem + 0.2) * fontSize
      const avoidRadius = (CASE_SIZE / VIEW) * s.width * 0.55

      const avoidPoints: Point[] = []
      const seen = new Set<string>()
      for (const move of pickerMoves) {
        for (const cell of pathCells(
          selectedDrawn.pos,
          move.to,
          selectedDrawn.seat,
        )) {
          const key =
            cell.kind === 'track' || cell.kind === 'home'
              ? `${cell.kind}:${cell.index}`
              : cell.kind
          if (seen.has(key)) continue
          seen.add(key)
          const c = pieceCenter(
            cell,
            selectedDrawn.seat,
            selectedDrawn.pieceIndex,
            middleShrink,
          )
          avoidPoints.push(boardToScreen(c.x, c.y))
        }
      }

      const next = fitDiePopover(
        ax,
        ay,
        pop.offsetWidth,
        pop.offsetHeight,
        gapPx,
        avoidPoints,
        avoidRadius,
      )
      setPopoverFit((prev) =>
        prev.side === next.side && prev.shift === next.shift ? prev : next,
      )
    }

    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [
    popoverStyle?.left,
    popoverStyle?.top,
    pickerMoves,
    selectedPieceIndex,
    selectedDrawn,
    middleShrink,
  ])

  return (
    <div className="board-surface" ref={surfaceRef}>
    <svg
      className="board-svg"
      viewBox={`${-FRAME_PAD} ${-FRAME_PAD} ${VIEW} ${VIEW}`}
      role="img"
      aria-label="Parchís board"
      onClick={onClearSelection}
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
        <NestYard key={seat} seat={seat} color={seatColors[seat]} />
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

      {SAFE_SQUARES.map((n) => {
        const cell = TRACK_CELLS[n - 1]
        const { x, y } = center(cell.col, cell.row)
        const { w, h } = rect(cell.col, cell.row)
        const outer = Math.min(w, h) * 0.28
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

      {drawn.map(
        ({
          playerIndex,
          pieceIndex,
          seat,
          color,
          pos,
          stackIndex,
          stackCount,
        }) => {
          const key = pieceKey(playerIndex, pieceIndex)
          const moving = motion?.get(key)
          const laid = pieceCenter(
            pos,
            seat,
            pieceIndex,
            middleShrink,
            moving ? 0 : stackIndex,
            moving ? 1 : stackCount,
          )
          const { x, y } = moving ?? laid
          const isCurrent = game !== null && playerIndex === game.currentPlayer
          const canPlay =
            !isAnimating && isCurrent && playable.has(pieceIndex)
          const selected =
            isCurrent && selectedPieceIndex === pieceIndex && canPlay
          const dieLabel = canPlay ? dieValues.get(pieceIndex) : undefined
          const pieceClass = [
            'piece',
            canPlay ? 'piece--playable' : '',
            selected ? 'piece--selected' : '',
            moving ? 'piece--moving' : '',
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <g
              key={`p-${playerIndex}-${pieceIndex}`}
              ref={(el) => {
                if (el) pieceElsRef.current.set(key, el)
                else pieceElsRef.current.delete(key)
              }}
              className={pieceClass}
              transform={`translate(${x} ${y})`}
              onClick={
                canPlay && onPieceClick
                  ? (e) => {
                      e.stopPropagation()
                      onPieceClick(pieceIndex)
                    }
                  : undefined
              }
              style={canPlay ? { cursor: 'pointer' } : undefined}
            >
              {canPlay ? (
                <circle
                  className="piece-highlight"
                  r={PIECE_R * 1.35}
                  fill="none"
                  strokeWidth={STROKE * 2.2}
                />
              ) : null}
              <circle
                r={PIECE_R}
                fill={NEST_COLOR[color]}
                stroke={PIECE_RIM}
                strokeWidth={PIECE_R * 0.22}
              />
              {dieLabel && dieLabel.length > 0 ? (
                <text
                  className="piece-die-label"
                  fontSize={
                    dieLabel.length > 1 ? PIECE_R * 0.95 : PIECE_R * 1.2
                  }
                >
                  {dieLabel.join(', ')}
                </text>
              ) : (
                <path
                  className="piece-crown"
                  d={crownPath(PIECE_R)}
                  fill="#FFFFFF"
                />
              )}
            </g>
          )
        },
      )}
    </svg>

    {popoverStyle && onPickMove ? (
      <div
        ref={popoverRef}
        className="piece-die-popover"
        data-side={popoverFit.side}
        style={popoverStyle}
        role="menu"
        aria-label="Choose die"
        onClick={(e) => e.stopPropagation()}
      >
        {pickerMoves.map((move) => (
          <button
            key={`${move.dieIndex}-${move.value}`}
            type="button"
            className="die-picker-btn"
            role="menuitem"
            onClick={() => onPickMove(move)}
          >
            {move.value}
          </button>
        ))}
        {onClearSelection ? (
          <button
            type="button"
            className="die-picker-cancel"
            aria-label="Cancel"
            onClick={onClearSelection}
          >
            ×
          </button>
        ) : null}
      </div>
    ) : null}
    </div>
  )
}
