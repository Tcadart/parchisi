import { useEffect, useRef, useState, type RefObject } from 'react'
import type { HomeSeat } from '../game/homeSeats'
import { pieceCenter } from '../game/pieceLayout'
import { pathCells } from '../game/rules'
import type { GameState, PiecePos } from '../game/types'

/** Average time per board cell along a continuous glide. */
const MS_PER_STEP = 72
/** Nest enter/exit single hop. */
const MS_NEST_HOP = 200

export type PieceVisual = { x: number; y: number }

export type PieceElsRef = RefObject<Map<string, SVGGElement | null>>

export function pieceKey(playerIndex: number, pieceIndex: number) {
  return `${playerIndex}-${pieceIndex}`
}

function clonePieces(pieces: PiecePos[][]): PiecePos[][] {
  return pieces.map((ps) => ps.map((p) => ({ ...p })))
}

function samePos(a: PiecePos, b: PiecePos): boolean {
  if (a.kind !== b.kind) return false
  if (a.kind === 'track' && b.kind === 'track') return a.index === b.index
  if (a.kind === 'home' && b.kind === 'home') return a.index === b.index
  return true
}

/** Mild ease-out over the whole path (no per-cell stop-go). */
function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

function hypot2(dx: number, dy: number): number {
  return Math.sqrt(dx * dx + dy * dy)
}

type Polyline = {
  pts: PieceVisual[]
  segLens: number[]
  total: number
}

function buildPolyline(pts: PieceVisual[]): Polyline {
  const segLens: number[] = []
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!
    const b = pts[i]!
    const d = hypot2(b.x - a.x, b.y - a.y)
    segLens.push(d)
    total += d
  }
  return { pts, segLens, total }
}

/** Distance-parameterized sample along a polyline; `t` in [0, 1]. */
function samplePolyline(line: Polyline, t: number): PieceVisual {
  const { pts, segLens, total } = line
  if (pts.length === 0) return { x: 0, y: 0 }
  if (pts.length === 1 || t <= 0) return { ...pts[0]! }
  if (t >= 1) return { ...pts[pts.length - 1]! }
  if (total === 0) return { ...pts[pts.length - 1]! }

  let remain = t * total
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i]!
    const a = pts[i]!
    const b = pts[i + 1]!
    if (remain <= len || i === segLens.length - 1) {
      const u = len === 0 ? 1 : Math.min(1, remain / len)
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
      }
    }
    remain -= len
  }
  return { ...pts[pts.length - 1]! }
}

function applyVisual(
  key: string,
  xy: PieceVisual,
  overrides: Map<string, PieceVisual>,
  pieceEls: Map<string, SVGGElement | null>,
) {
  const cur = overrides.get(key)
  if (cur) {
    cur.x = xy.x
    cur.y = xy.y
  } else {
    overrides.set(key, { ...xy })
  }
  pieceEls.get(key)?.setAttribute('transform', `translate(${xy.x} ${xy.y})`)
}

/**
 * Animates piece centers along the board path when `game.pieces` changes.
 * Returns a map of overrides while moving; `null` means use laid-out positions.
 * During motion, transforms are written imperatively via `pieceElsRef` each frame.
 */
export function usePieceMotion(
  game: GameState | null,
  middleShrink: number,
  onAnimatingChange?: (animating: boolean) => void,
  pieceElsRef?: PieceElsRef,
): Map<string, PieceVisual> | null {
  const [overrides, setOverrides] = useState<Map<string, PieceVisual> | null>(
    null,
  )
  /** Last positions that finished animating (or snapped). */
  const settledRef = useRef<PiecePos[][] | null>(null)
  const settledSeatsRef = useRef<HomeSeat[] | null>(null)
  const animGenRef = useRef(0)
  const onAnimRef = useRef(onAnimatingChange)
  onAnimRef.current = onAnimatingChange

  useEffect(() => {
    if (!game) {
      settledRef.current = null
      settledSeatsRef.current = null
      animGenRef.current += 1
      setOverrides(null)
      onAnimRef.current?.(false)
      return
    }

    const settled = settledRef.current
    const settledSeats = settledSeatsRef.current

    // First paint / seat layout change: snap, no motion.
    if (
      !settled ||
      !settledSeats ||
      settled.length !== game.pieces.length ||
      settledSeats.some((s, i) => s !== game.seats[i])
    ) {
      settledRef.current = clonePieces(game.pieces)
      settledSeatsRef.current = [...game.seats]
      animGenRef.current += 1
      setOverrides(null)
      onAnimRef.current?.(false)
      return
    }

    type Traveler = {
      key: string
      playerIndex: number
      pieceIndex: number
      seat: HomeSeat
      /** Polyline including start center (segment lengths cached). */
      path: Polyline
      duration: number
      /** Delay before this piece starts gliding (capture returns wait for eater). */
      startMs: number
    }

    const movers: {
      key: string
      playerIndex: number
      pieceIndex: number
      seat: HomeSeat
      waypoints: PiecePos[]
      nestHop: boolean
      from: PiecePos
    }[] = []

    for (let p = 0; p < game.pieces.length; p++) {
      for (let i = 0; i < game.pieces[p].length; i++) {
        const from = settled[p][i]
        const to = game.pieces[p][i]
        if (samePos(from, to)) continue
        const seat = game.seats[p]
        const waypoints = pathCells(from, to, seat)
        if (waypoints.length === 0) continue
        movers.push({
          key: pieceKey(p, i),
          playerIndex: p,
          pieceIndex: i,
          seat,
          waypoints,
          nestHop: to.kind === 'nest' || from.kind === 'nest',
          from,
        })
      }
    }

    if (movers.length === 0) return

    // Captured pieces return to nest in the same state update as the eater.
    // Hold them on the capture square until the eater visually lands there.
    const travelers: Traveler[] = movers.map((m) => {
      let startStep = 0
      const returningToNest =
        m.waypoints.length === 1 &&
        m.waypoints[0]!.kind === 'nest' &&
        m.from.kind !== 'nest'
      if (returningToNest) {
        for (const eater of movers) {
          if (eater.key === m.key) continue
          const landIdx = eater.waypoints.findIndex((wp) =>
            samePos(wp, m.from),
          )
          if (landIdx >= 0) {
            startStep = landIdx + 1
            break
          }
        }
      }

      const start = pieceCenter(m.from, m.seat, m.pieceIndex, middleShrink)
      const path = buildPolyline([
        start,
        ...m.waypoints.map((wp) =>
          pieceCenter(wp, m.seat, m.pieceIndex, middleShrink),
        ),
      ])
      const duration =
        m.nestHop && m.waypoints.length === 1
          ? MS_NEST_HOP
          : m.waypoints.length * MS_PER_STEP

      return {
        key: m.key,
        playerIndex: m.playerIndex,
        pieceIndex: m.pieceIndex,
        seat: m.seat,
        path,
        duration,
        startMs: startStep * MS_PER_STEP,
      }
    })

    const targetPieces = clonePieces(game.pieces)
    const gen = ++animGenRef.current
    onAnimRef.current?.(true)

    const live = new Map<string, PieceVisual>()
    for (const t of travelers) {
      live.set(t.key, { ...t.path.pts[0]! })
    }
    setOverrides(live)

    let cancelled = false
    let rafId = 0
    const totalMs = Math.max(
      ...travelers.map((t) => t.startMs + t.duration),
      MS_PER_STEP,
    )
    const t0 = performance.now()

    const tick = (now: number) => {
      if (cancelled || animGenRef.current !== gen) return

      const pieceEls = pieceElsRef?.current ?? new Map()
      const elapsed = now - t0

      for (const t of travelers) {
        const local = elapsed - t.startMs
        if (local <= 0) {
          applyVisual(t.key, t.path.pts[0]!, live, pieceEls)
          continue
        }
        const p = Math.min(1, local / t.duration)
        const xy = samplePolyline(t.path, easeOutCubic(p))
        applyVisual(t.key, xy, live, pieceEls)
      }

      if (elapsed < totalMs) {
        rafId = window.requestAnimationFrame(tick)
        return
      }

      settledRef.current = targetPieces
      setOverrides(null)
      onAnimRef.current?.(false)
    }

    rafId = window.requestAnimationFrame(tick)

    return () => {
      cancelled = true
      window.cancelAnimationFrame(rafId)
      if (animGenRef.current === gen) {
        onAnimRef.current?.(false)
      }
    }
  }, [game, middleShrink, pieceElsRef])

  return overrides
}
