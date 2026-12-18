import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

type Props = {
  canLeave: boolean
  /** When true, show the Stats menu item (match in progress). */
  canStats?: boolean
  /** Whether the stats panel is open. */
  statsOpen?: boolean
  /** Whether the match history dialog is open (shown with Stats). */
  historyOpen?: boolean
  /** Bump to focus the menu trigger (keyboard realm swap). */
  focusToken?: number
  onRules: () => void
  onSettings: () => void
  /** Per-player looks (shown during a match). */
  onPlayers?: () => void
  onToggleStats?: () => void
  onToggleHistory?: () => void
  onAbout: () => void
  onLeave: () => void
}

function MenuIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="toolbar-menu-icon"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export default function ToolbarMenu({
  canLeave,
  canStats = false,
  statsOpen = false,
  historyOpen = false,
  focusToken = 0,
  onRules,
  onSettings,
  onPlayers,
  onToggleStats,
  onToggleHistory,
  onAbout,
  onLeave,
}: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (focusToken === 0) return
    triggerRef.current?.focus({ preventScroll: true })
  }, [focusToken])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const run = (action: () => void) => {
    setOpen(false)
    action()
  }

  return (
    <div className="toolbar-menu" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="settings-cog-btn"
        aria-label="Menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <svg
          className="settings-cog-icon"
          viewBox="0 0 24 24"
          width="22"
          height="22"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M3 6h18v2H3V6Zm0 5h18v2H3v-2Zm0 5h18v2H3v-2Z"
          />
        </svg>
      </button>

      {open ? (
        <div
          id={menuId}
          className="toolbar-menu-panel"
          role="menu"
          aria-label="App menu"
        >
          <button
            type="button"
            className="toolbar-menu-item"
            role="menuitem"
            onClick={() => run(onRules)}
          >
            <MenuIcon>
              <path
                fill="currentColor"
                d="M11 7h2v2h-2V7Zm0 4h2v6h-2v-6Zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8Z"
              />
            </MenuIcon>
            Rules
          </button>
          <button
            type="button"
            className="toolbar-menu-item"
            role="menuitem"
            onClick={() => run(onSettings)}
          >
            <MenuIcon>
              <path
                fill="currentColor"
                d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.07 7.07 0 0 0-1.63-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94L2.83 14.52a.5.5 0 0 0-.12.64l1.92 3.32c.14.24.43.34.68.24l2.39-.96c.5.39 1.04.71 1.63.94l.36 2.54c.05.24.26.42.5.42h3.84c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.55 1.63-.94l2.39.96c.25.1.54 0 .68-.24l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2Z"
              />
            </MenuIcon>
            Settings
          </button>
          {canStats && onPlayers ? (
            <button
              type="button"
              className="toolbar-menu-item"
              role="menuitem"
              onClick={() => run(onPlayers)}
            >
              <MenuIcon>
                <path
                  fill="currentColor"
                  d="M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13Zm8 0c-.29 0-.62.02-.97.05A4.22 4.22 0 0 1 17 16.5V19h6v-2.5c0-2.33-4.67-3.5-7-3.5Z"
                />
              </MenuIcon>
              Players
            </button>
          ) : null}
          {canStats && onToggleStats ? (
            <button
              type="button"
              className="toolbar-menu-item"
              role="menuitemcheckbox"
              aria-checked={statsOpen}
              onClick={() => run(onToggleStats)}
            >
              <MenuIcon>
                <path
                  fill="currentColor"
                  d="M5 9.2h3V19H5V9.2ZM10.6 5h2.8v14h-2.8V5ZM16.2 13H19v6h-2.8v-6Z"
                />
              </MenuIcon>
              Stats
            </button>
          ) : null}
          {canStats && onToggleHistory ? (
            <button
              type="button"
              className="toolbar-menu-item"
              role="menuitemcheckbox"
              aria-checked={historyOpen}
              onClick={() => run(onToggleHistory)}
            >
              <MenuIcon>
                <path
                  fill="currentColor"
                  d="M3 19h18v2H3v-2Zm1.3-3.3 4.9-5.5 3.6 3 5.6-6.6 1.5 1.3-6.9 8.1-3.6-3-3.6 4-1.5-1.3Z"
                />
              </MenuIcon>
              History
            </button>
          ) : null}
          <button
            type="button"
            className="toolbar-menu-item"
            role="menuitem"
            onClick={() => run(onAbout)}
          >
            <MenuIcon>
              <path
                fill="currentColor"
                d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-6h2v6Zm0-8h-2V7h2v2Z"
              />
            </MenuIcon>
            About
          </button>
          {canLeave ? (
            <button
              type="button"
              className="toolbar-menu-item"
              role="menuitem"
              onClick={() => run(onLeave)}
            >
              <MenuIcon>
                <path
                  fill="currentColor"
                  d="M10.09 15.59 11.5 17l5-5-5-5-1.41 1.41L12.67 11H3v2h9.67l-2.58 2.59ZM19 3H5a2 2 0 0 0-2 2v4h2V5h14v14H5v-4H3v4a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2Z"
                />
              </MenuIcon>
              Leave
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
