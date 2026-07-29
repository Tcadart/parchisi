import { useEffect, useState } from 'react'

type DocFs = Document & {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
  webkitExitFullScreen?: () => Promise<void> | void
}

type ElFs = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void
  webkitRequestFullScreen?: () => Promise<void> | void
}

function fullscreenElement(): Element | null {
  const doc = document as DocFs
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null
}

function canRequestFullscreen(): boolean {
  const el = document.documentElement as ElFs
  return Boolean(
    el.requestFullscreen ??
      el.webkitRequestFullscreen ??
      el.webkitRequestFullScreen,
  )
}

async function enterFullscreen(): Promise<void> {
  const el = document.documentElement as ElFs
  if (el.requestFullscreen) {
    await el.requestFullscreen()
    return
  }
  const legacy = el.webkitRequestFullscreen ?? el.webkitRequestFullScreen
  if (legacy) await legacy.call(el)
}

async function exitFullscreen(): Promise<void> {
  const doc = document as DocFs
  if (document.exitFullscreen) {
    await document.exitFullscreen()
    return
  }
  const legacy = doc.webkitExitFullscreen ?? doc.webkitExitFullScreen
  if (legacy) await legacy.call(doc)
}

export default function FullscreenToggle() {
  const [active, setActive] = useState(false)
  const [supported, setSupported] = useState(true)

  useEffect(() => {
    setSupported(canRequestFullscreen())
    setActive(fullscreenElement() !== null)

    const sync = () => setActive(fullscreenElement() !== null)
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
    }
  }, [])

  if (!supported) return null

  return (
    <button
      type="button"
      className="settings-cog-btn"
      onClick={() => {
        void (active ? exitFullscreen() : enterFullscreen())
      }}
      aria-label={active ? 'Exit fullscreen' : 'Enter fullscreen'}
      aria-pressed={active}
    >
      <svg
        className="settings-cog-icon"
        viewBox="0 0 24 24"
        width="22"
        height="22"
        aria-hidden="true"
      >
        {active ? (
          <path
            fill="currentColor"
            d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"
          />
        ) : (
          <path
            fill="currentColor"
            d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"
          />
        )}
      </svg>
    </button>
  )
}
