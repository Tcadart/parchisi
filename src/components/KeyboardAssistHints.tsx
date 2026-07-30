import { useEffect, useState } from 'react'
import { isTypingTarget } from '../game/fullscreen'

/** Keys shown in the strip → Event.key values that light that badge. */
const HINT_KEYS: { id: string; match: (key: string) => boolean }[] = [
  { id: 'ArrowLeft', match: (k) => k === 'ArrowLeft' },
  { id: 'ArrowRight', match: (k) => k === 'ArrowRight' },
  { id: 'Enter', match: (k) => k === 'Enter' },
  { id: 'Escape', match: (k) => k === 'Escape' },
  { id: 'M', match: (k) => k === 'm' || k === 'M' },
  { id: 'F', match: (k) => k === 'f' || k === 'F' },
]

function hintIdForKey(key: string): string | null {
  return HINT_KEYS.find((h) => h.match(key))?.id ?? null
}

/** Compact on-screen keyboard cheat sheet (pointer-events none). */
export default function KeyboardAssistHints() {
  const [pressed, setPressed] = useState<ReadonlySet<string>>(() => new Set())

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isTypingTarget(event.target)) return
      const id = hintIdForKey(event.key)
      if (id === null) return
      setPressed((prev) => {
        if (prev.has(id)) return prev
        const next = new Set(prev)
        next.add(id)
        return next
      })
    }
    const onKeyUp = (event: KeyboardEvent) => {
      const id = hintIdForKey(event.key)
      if (id === null) return
      setPressed((prev) => {
        if (!prev.has(id)) return prev
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
    const clearAll = () => setPressed(new Set())
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clearAll)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', clearAll)
    }
  }, [])

  function kbdClass(id: string) {
    return pressed.has(id) ? 'keyboard-assist-kbd--pressed' : undefined
  }

  return (
    <div className="keyboard-assist" aria-hidden="true">
      <span className="keyboard-assist-item">
        <kbd className={kbdClass('ArrowLeft')}>←</kbd>
        <kbd className={kbdClass('ArrowRight')}>→</kbd>
        Select piece
      </span>
      <span className="keyboard-assist-item">
        <kbd className={kbdClass('Enter')}>Enter</kbd>
        Confirm
      </span>
      <span className="keyboard-assist-item">
        <kbd className={kbdClass('Escape')}>Esc</kbd>
        Back
      </span>
      <span className="keyboard-assist-item">
        <kbd className={kbdClass('M')}>M</kbd>
        Menu / game
      </span>
      <span className="keyboard-assist-item">
        <kbd className={kbdClass('F')}>F</kbd>
        Fullscreen
      </span>
    </div>
  )
}
