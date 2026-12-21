import { useLayoutEffect, useRef, useState } from 'react'
import type { PlayerColor } from '../game/constants'
import { eventText, sampleTurn, type MatchEvent, type MatchStats } from '../game/matchStats'

type Props = {
  stats: MatchStats
  /** Color per playerIndex. */
  colors: PlayerColor[]
  /** Display name per playerIndex. */
  names: string[]
  /** Index into `stats.events` of the highlighted event, if any. */
  selected: number | null
  onSelect: (eventIndex: number | null) => void
}

/** Player color, or neutral ink for legend / list samples. */
export type EventIconColor = PlayerColor | 'neutral'

/*
 * The SVG viewBox tracks the rendered width (1 unit = 1 CSS px), so labels
 * and icons keep a readable size on phones instead of shrinking with the
 * chart; only the plot area stretches.
 */
const PAD_L = 38
const PAD_R = 14
const PAD_T = 14
const PAD_B = 26
const MIN_W = 260
const FALLBACK_W = 360
/** Icon radius; hit target is larger for touch. */
const ICON_R = 8
const HIT_R = 14

/** Event glyph centered on 0,0 with radius ~ICON_R. */
export function EventIcon({
  kind,
  color,
}: {
  kind: MatchEvent['kind']
  color: EventIconColor
}) {
  const r = ICON_R
  if (kind === 'capture') {
    const d = r * 0.42
    return (
      <>
        <circle r={r} className={`history-icon-disc history-stroke--${color}`} />
        <path
          d={`M${-d} ${-d} L${d} ${d} M${d} ${-d} L${-d} ${d}`}
          className="history-icon-mark"
        />
      </>
    )
  }
  if (kind === 'nestReturn') {
    // Down arrow into a tray: piece sent back to the nest.
    const a = r * 0.45
    return (
      <>
        <circle r={r} className={`history-icon-disc history-stroke--${color}`} />
        <path
          d={`M0 ${-a} L0 ${a * 0.55} M${-a * 0.6} ${-a * 0.05} L0 ${a * 0.55} L${a * 0.6} ${-a * 0.05} M${-a} ${a} L${a} ${a}`}
          className="history-icon-mark"
        />
      </>
    )
  }
  const pts = Array.from({ length: 10 }, (_, i) => {
    const rr = i % 2 === 0 ? r * 1.05 : r * 0.45
    const ang = -Math.PI / 2 + (i * Math.PI) / 5
    return `${(rr * Math.cos(ang)).toFixed(2)},${(rr * Math.sin(ang)).toFixed(2)}`
  }).join(' ')
  return <polygon points={pts} className={`history-icon-star history-fill--${color}`} />
}

/** Small standalone SVG of an event glyph (legend, lists). */
export function EventGlyph({
  kind,
  color = 'neutral',
}: {
  kind: MatchEvent['kind']
  color?: EventIconColor
}) {
  const v = ICON_R + 2
  return (
    <svg
      className="history-glyph"
      viewBox={`${-v} ${-v} ${2 * v} ${2 * v}`}
      aria-hidden="true"
    >
      <EventIcon kind={kind} color={color} />
    </svg>
  )
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(FALLBACK_W)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth
      if (w > 0) setWidth(w)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/**
 * Each seat's progress toward victory (0-100 %) over the match, with markers
 * on lost pieces, 3-doubles nest returns and pieces brought home. Markers are
 * tappable: the selected one is described under the chart.
 */
export default function MatchProgressChart({
  stats,
  colors,
  names,
  selected,
  onSelect,
}: Props) {
  const [boxRef, measured] = useWidth<HTMLDivElement>()
  const { timeline, events } = stats
  const n = Math.max(1, stats.players.length)

  if (timeline.length < 2) {
    return (
      <p className="history-empty">
        The chart appears after the first moves.
      </p>
    )
  }

  const W = Math.max(MIN_W, Math.round(measured))
  const H = Math.round(Math.min(280, Math.max(180, W * 0.5)))
  const plotW = W - PAD_L - PAD_R
  const plotH = H - PAD_T - PAD_B

  const lastTurn = timeline[timeline.length - 1]!.rolls / n
  const xMax = Math.max(1, Math.ceil(lastTurn))
  const x = (rolls: number) => PAD_L + (rolls / n / xMax) * plotW
  const y = (pct: number) => PAD_T + plotH - (pct / 100) * plotH

  // Roughly one tick label per 56 px, on round turn numbers.
  const maxTicks = Math.max(2, Math.floor(plotW / 56))
  const rawStep = xMax / maxTicks
  const tickStep =
    [1, 2, 5, 10, 20, 25, 50, 100].find((s) => s >= rawStep) ??
    Math.ceil(rawStep / 100) * 100
  const ticks: number[] = []
  for (let t = 0; t <= xMax; t += tickStep) ticks.push(t)

  // Finishes under captures / penalties; the selected marker on top.
  const order: Record<MatchEvent['kind'], number> = {
    finish: 0,
    capture: 1,
    nestReturn: 2,
  }
  const markers = events
    .map((e, index) => ({ e, index }))
    .sort((a, b) => {
      if (a.index === selected) return 1
      if (b.index === selected) return -1
      return order[a.e.kind] - order[b.e.kind]
    })

  const selectedEvent = selected !== null ? events[selected] : undefined

  return (
    <figure className="history-chart">
      <div className="history-chart-box" ref={boxRef}>
        <svg
          className="history-chart-svg"
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Progress toward victory over ${xMax} turns, with ${events.length} key events`}
          onClick={() => onSelect(null)}
        >
          {[0, 25, 50, 75, 100].map((pct) => (
            <g key={pct}>
              <line
                className={pct === 0 ? 'history-axis' : 'history-grid'}
                x1={PAD_L}
                x2={W - PAD_R}
                y1={y(pct)}
                y2={y(pct)}
              />
              {pct % 50 === 0 ? (
                <text
                  className="history-label"
                  x={PAD_L - 6}
                  y={y(pct) + 4}
                  textAnchor="end"
                >
                  {pct}%
                </text>
              ) : null}
            </g>
          ))}
          {ticks.map((t) => (
            <text
              key={t}
              className="history-label"
              x={PAD_L + (t / xMax) * plotW}
              y={H - 6}
              textAnchor="middle"
            >
              {t}
            </text>
          ))}

          {colors.map((color, i) => (
            <polyline
              key={i}
              className={`history-line history-stroke--${color}`}
              points={timeline
                .map(
                  (s) =>
                    `${x(s.rolls).toFixed(1)},${y(s.progress[i] ?? 0).toFixed(1)}`,
                )
                .join(' ')}
            >
              <title>{names[i]}</title>
            </polyline>
          ))}

          {markers.map(({ e, index }) => {
            const s = timeline[Math.min(e.sample, timeline.length - 1)]!
            const color = colors[e.player] ?? 'neutral'
            const isSelected = index === selected
            return (
              <g
                key={index}
                className={`history-marker${isSelected ? ' is-selected' : ''}`}
                transform={`translate(${x(s.rolls).toFixed(1)} ${y(s.progress[e.player] ?? 0).toFixed(1)})`}
                onClick={(ev) => {
                  ev.stopPropagation()
                  onSelect(isSelected ? null : index)
                }}
              >
                <title>{`Turn ${sampleTurn(stats, e.sample)}: ${eventText(e, names)}`}</title>
                <circle r={HIT_R} className="history-hit" />
                {isSelected ? (
                  <circle r={ICON_R + 4} className="history-selected-ring" />
                ) : null}
                <EventIcon kind={e.kind} color={color} />
              </g>
            )
          })}
        </svg>
      </div>

      <figcaption className="history-chart-caption">
        <ul className="history-legend" aria-label="Players">
          {colors.map((color, i) => (
            <li key={i} className="history-legend-item">
              <span className={`history-legend-line history-bg--${color}`} />
              {names[i]}
            </li>
          ))}
        </ul>
        <ul className="history-legend" aria-label="Markers">
          <li className="history-legend-item">
            <EventGlyph kind="capture" />
            Piece lost
          </li>
          <li className="history-legend-item">
            <EventGlyph kind="nestReturn" />
            3 doubles
          </li>
          <li className="history-legend-item">
            <EventGlyph kind="finish" />
            Piece home
          </li>
        </ul>
        <p className="history-chart-detail" aria-live="polite">
          {selectedEvent
            ? `Turn ${sampleTurn(stats, selectedEvent.sample)}: ${eventText(selectedEvent, names)}`
            : 'Tap a marker for details. X axis: turns.'}
        </p>
      </figcaption>
    </figure>
  )
}
