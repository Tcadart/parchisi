import {
  useId,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react'

type Props = {
  title: string
  titleId?: string
  onClose: () => void
  closeLabel?: string
  className?: string
  children: ReactNode
}

type DragState = {
  pointerId: number
  startX: number
  startY: number
  originX: number
  originY: number
}

export default function DialogWindow({
  title,
  titleId: titleIdProp,
  onClose,
  closeLabel = 'Close',
  className,
  children,
}: Props) {
  const autoId = useId()
  const titleId = titleIdProp ?? autoId
  const dragRef = useRef<DragState | null>(null)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)

  function onHeaderPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    if ((e.target as HTMLElement).closest('button')) return

    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    }
    setDragging(true)
  }

  function onHeaderPointerMove(e: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    setOffset({
      x: drag.originX + (e.clientX - drag.startX),
      y: drag.originY + (e.clientY - drag.startY),
    })
  }

  function endDrag(e: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    dragRef.current = null
    setDragging(false)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const dialogClass = className
    ? `settings-dialog ${className}`
    : 'settings-dialog'

  return (
    <div
      className="settings-overlay"
      role="presentation"
      onClick={onClose}
    >
      <div
        className={dialogClass}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
        data-dragging={dragging ? 'true' : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="settings-dialog-header"
          onPointerDown={onHeaderPointerDown}
          onPointerMove={onHeaderPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <h2 id={titleId} className="settings-dialog-title">
            {title}
          </h2>
          <button
            type="button"
            className="settings-close-btn"
            onClick={onClose}
            aria-label={closeLabel}
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
