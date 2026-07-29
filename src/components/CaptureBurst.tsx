import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from 'react'
import type { PieceVisual } from './usePieceMotion'

const BURST_MS = 480
const SPARK_COUNT = 10
const SPARK_HUES = ['#ffd36b', '#ff8a5c', '#ff4d2e', '#fff7e8', '#ffb347'] as const

export type CaptureBurstSpec = {
  id: number
  /** Board-surface % (same space as die popover). */
  leftPct: number
  topPct: number
}

type BurstProps = CaptureBurstSpec & {
  onDone: (id: number) => void
}

function CaptureBurst({ id, leftPct, topPct, onDone }: BurstProps) {
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  useEffect(() => {
    const t = window.setTimeout(() => onDoneRef.current(id), BURST_MS)
    return () => window.clearTimeout(t)
  }, [id])

  return (
    <div
      className="capture-burst"
      style={{ left: `${leftPct}%`, top: `${topPct}%` }}
      aria-hidden="true"
    >
      <span className="capture-burst__flash" />
      <span className="capture-burst__ring" />
      {Array.from({ length: SPARK_COUNT }, (_, i) => (
        <span
          key={`${id}-${i}`}
          className="capture-burst__spark"
          style={
            {
              '--spark-angle': `${(360 / SPARK_COUNT) * i + (i % 2) * 8}deg`,
              '--spark-delay': `${(i % 4) * 18}ms`,
              '--spark-hue': SPARK_HUES[i % SPARK_HUES.length],
              '--spark-travel': `${0.55 + (i % 3) * 0.18}rem`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

export type CaptureBurstHandle = {
  spawn: (at: PieceVisual, view: number, framePad: number) => void
}

type HostProps = {
  handleRef: Ref<CaptureBurstHandle | null>
}

/**
 * Own state so spawning a burst does not re-render the board SVG (keeps glide smooth).
 */
export function CaptureBurstHost({ handleRef }: HostProps) {
  const [bursts, setBursts] = useState<CaptureBurstSpec[]>([])
  const idRef = useRef(0)

  useImperativeHandle(
    handleRef,
    () => ({
      spawn(at, view, framePad) {
        idRef.current += 1
        const id = idRef.current
        setBursts((prev) => [
          ...prev,
          {
            id,
            leftPct: ((at.x + framePad) / view) * 100,
            topPct: ((at.y + framePad) / view) * 100,
          },
        ])
      },
    }),
    [],
  )

  return (
    <>
      {bursts.map((burst) => (
        <CaptureBurst
          key={burst.id}
          id={burst.id}
          leftPct={burst.leftPct}
          topPct={burst.topPct}
          onDone={(doneId) =>
            setBursts((prev) => prev.filter((b) => b.id !== doneId))
          }
        />
      ))}
    </>
  )
}

export default CaptureBurst
