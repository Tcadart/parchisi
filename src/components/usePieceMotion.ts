import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { ANIMATION_SPEED_DEFAULT } from '../game/boardSettings'
import type { HomeSeat } from '../game/homeSeats'
import { CASE_SIZE, pieceCenter, stackPlacement } from '../game/pieceLayout'
import { pathCells } from '../game/rules'
import type { GameState, PiecePos } from '../game/types'

/** ms to travel one case-width at default speed — keeps visual speed steady on diagonals. */
const MS_PER_CASE = 78
const MIN_MOVE_MS = 140
const MAX_MOVE_MS = 780
/** Nest enter/exit single hop at default speed. */
const MS_NEST_HOP = 200

export type PieceVisual = { x: number; y: number }

export type PieceElsRef = RefObject<Map<string, SVGGElement | null>>

const emptyPieceEls = new Map<string, SVGGElement | null>()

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

/** Smooth accel/decel — steadier than ease-out on long bonus runs. */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

/** Inverse of easeInOutCubic for scheduling capture bursts to visual land. */
function inverseEaseInOutCubic(s: number): number {
  if (s <= 0) return 0
  if (s >= 1) return 1
  let lo = 0
  let hi = 1
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2
    if (easeInOutCubic(mid) < s) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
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

/** Distance along polyline from pts[0] to pts[index] (inclusive). */
function distToPoint(line: Polyline, index: number): number {
  if (index <= 0) return 0
  let d = 0
  const last = Math.min(index, line.segLens.length)
  for (let i = 0; i < last; i++) d += line.segLens[i]!
  return d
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

function durationScale(animationSpeed: number): number {
  return ANIMATION_SPEED_DEFAULT / animationSpeed
}

function durationForPath(
  path: Polyline,
  nestHop: boolean,
  waypointCount: number,
  animationSpeed: number,
): number {
  const scale = durationScale(animationSpeed)
  if (nestHop && waypointCount === 1) return Math.round(MS_NEST_HOP * scale)
  if (path.total <= 0) return Math.round(MIN_MOVE_MS * scale)
  const ms = (path.total / CASE_SIZE) * MS_PER_CASE * scale
  return Math.min(
    Math.round(MAX_MOVE_MS * scale),
    Math.max(Math.round(MIN_MOVE_MS * scale), ms),
  )
}

function formatTranslate(x: number, y: number): string {
  // 3 decimals in board units is sub-pixel on typical screens; avoids string thrash.
  return `translate(${x.toFixed(3)} ${y.toFixed(3)})`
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
  pieceEls.get(key)?.setAttribute('transform', formatTranslate(xy.x, xy.y))
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * Animates piece centers along the board path when `game.pieces` changes.
 * Returns a map of overrides while moving; `null` means use laid-out positions.
 * During motion, transforms are written imperatively via `pieceElsRef` each frame.
 * Fires `onCaptureBurst` when an eater visually lands on a captured piece.
 */
export function usePieceMotion(
  game: GameState | null,
  middleShrink: number,
  onAnimatingChange?: (animating: boolean) => void,
  pieceElsRef?: PieceElsRef,
  onCaptureBurst?: (at: PieceVisual) => void,
  animationSpeed: number = ANIMATION_SPEED_DEFAULT,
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
  const onCaptureRef = useRef(onCaptureBurst)
  onCaptureRef.current = onCaptureBurst

  useLayoutEffect(() => {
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
      path: Polyline
      duration: number
      /** Delay before this piece starts gliding (capture returns wait for eater). */
      startMs: number
      /** Fire eat burst when this delayed return begins (eater has landed). */
      captureBurst: boolean
    }

    const movers: {
      key: string
      playerIndex: number
      pieceIndex: number
      seat: HomeSeat
      waypoints: PiecePos[]
      nestHop: boolean
      from: PiecePos
      to: PiecePos
    }[] = []

    for (let p = 0; p < game.pieces.length; p++) {
      for (let i = 0; i < game.pieces[p]!.length; i++) {
        const from = settled[p]![i]!
        const to = game.pieces[p]![i]!
        if (samePos(from, to)) continue
        const seat = game.seats[p]!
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
          to,
        })
      }
    }

    if (movers.length === 0) return

    const targetPieces = clonePieces(game.pieces)

    if (prefersReducedMotion()) {
      settledRef.current = targetPieces
      animGenRef.current += 1
      setOverrides(null)
      onAnimRef.current?.(false)
      for (const m of movers) {
        if (
          m.waypoints.length === 1 &&
          m.waypoints[0]!.kind === 'nest' &&
          m.from.kind !== 'nest'
        ) {
          const startStack = stackPlacement(
            settled,
            game.seats,
            m.playerIndex,
            m.pieceIndex,
          )
          onCaptureRef.current?.(
            pieceCenter(
              m.from,
              m.seat,
              m.pieceIndex,
              middleShrink,
              startStack.stackIndex,
              startStack.stackCount,
            ),
          )
        }
      }
      return
    }

    // Captured pieces return to nest in the same state update as the eater.
    // Hold them on the capture square until the eater visually lands there.
    type Draft = {
      key: string
      path: Polyline
      duration: number
      nestHop: boolean
      waypointCount: number
      from: PiecePos
      /** Index into path.pts where eater lands on capture square; -1 if N/A. */
      landPtIndex: number
      captureBurst: boolean
      eaterKey: string | null
    }

    const drafts: Draft[] = movers.map((m) => {
      let landPtIndex = -1
      let captureBurst = false
      let eaterKey: string | null = null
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
            // path.pts[0]=start, pts[1]=first waypoint → land at landIdx+1
            landPtIndex = landIdx + 1
            captureBurst = true
            eaterKey = eater.key
            break
          }
        }
      }

      const startStack = stackPlacement(
        settled,
        game.seats,
        m.playerIndex,
        m.pieceIndex,
      )
      const endStack = stackPlacement(
        targetPieces,
        game.seats,
        m.playerIndex,
        m.pieceIndex,
      )
      const start = pieceCenter(
        m.from,
        m.seat,
        m.pieceIndex,
        middleShrink,
        startStack.stackIndex,
        startStack.stackCount,
      )
      const mids = m.waypoints.slice(0, -1).map((wp) =>
        pieceCenter(wp, m.seat, m.pieceIndex, middleShrink),
      )
      const end = pieceCenter(
        m.to,
        m.seat,
        m.pieceIndex,
        middleShrink,
        endStack.stackIndex,
        endStack.stackCount,
      )
      const path = buildPolyline([start, ...mids, end])
      const duration = durationForPath(
        path,
        m.nestHop,
        m.waypoints.length,
        animationSpeed,
      )

      return {
        key: m.key,
        path,
        duration,
        nestHop: m.nestHop,
        waypointCount: m.waypoints.length,
        from: m.from,
        landPtIndex,
        captureBurst,
        eaterKey,
      }
    })

    const byKey = new Map(drafts.map((d) => [d.key, d]))

    const travelers: Traveler[] = drafts.map((d) => {
      let startMs = 0
      if (d.eaterKey && d.landPtIndex >= 0) {
        const eater = byKey.get(d.eaterKey)
        if (eater && eater.path.total > 0) {
          const frac = distToPoint(eater.path, d.landPtIndex) / eater.path.total
          startMs = eater.duration * inverseEaseInOutCubic(frac)
        } else if (eater) {
          startMs = eater.duration
        }
      }
      return {
        key: d.key,
        path: d.path,
        duration: d.duration,
        startMs,
        captureBurst: d.captureBurst,
      }
    })

    const gen = ++animGenRef.current
    onAnimRef.current?.(true)

    const live = new Map<string, PieceVisual>()
    for (const t of travelers) {
      live.set(t.key, { ...t.path.pts[0]! })
    }
    setOverrides(live)

    let cancelled = false
    let rafId = 0
    const burstFired = new Set<string>()
    const totalMs = Math.max(
      ...travelers.map((t) => t.startMs + t.duration),
      Math.round(MIN_MOVE_MS * durationScale(animationSpeed)),
    )
    const t0 = performance.now()

    const tick = (now: number) => {
      if (cancelled || animGenRef.current !== gen) return

      const pieceEls = pieceElsRef?.current ?? emptyPieceEls
      const elapsed = now - t0

      for (const t of travelers) {
        if (
          t.captureBurst &&
          !burstFired.has(t.key) &&
          elapsed >= t.startMs
        ) {
          burstFired.add(t.key)
          onCaptureRef.current?.(t.path.pts[0]!)
        }

        const local = elapsed - t.startMs
        if (local <= 0) {
          applyVisual(t.key, t.path.pts[0]!, live, pieceEls)
          continue
        }
        const p = Math.min(1, local / t.duration)
        const xy = samplePolyline(t.path, easeInOutCubic(p))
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
  }, [game, middleShrink, pieceElsRef, animationSpeed])

  return overrides
}
