type DocFs = Document & {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
  webkitExitFullScreen?: () => Promise<void> | void
}

type ElFs = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void
  webkitRequestFullScreen?: () => Promise<void> | void
}

export function fullscreenElement(): Element | null {
  const doc = document as DocFs
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null
}

export function canRequestFullscreen(): boolean {
  const el = document.documentElement as ElFs
  return Boolean(
    el.requestFullscreen ??
      el.webkitRequestFullscreen ??
      el.webkitRequestFullScreen,
  )
}

export async function enterFullscreen(): Promise<void> {
  const el = document.documentElement as ElFs
  if (el.requestFullscreen) {
    await el.requestFullscreen()
    return
  }
  const legacy = el.webkitRequestFullscreen ?? el.webkitRequestFullScreen
  if (legacy) await legacy.call(el)
}

export async function exitFullscreen(): Promise<void> {
  const doc = document as DocFs
  if (document.exitFullscreen) {
    await document.exitFullscreen()
    return
  }
  const legacy = doc.webkitExitFullscreen ?? doc.webkitExitFullScreen
  if (legacy) await legacy.call(doc)
}

export async function toggleFullscreen(): Promise<void> {
  if (fullscreenElement()) await exitFullscreen()
  else await enterFullscreen()
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    Boolean(target.isContentEditable)
  )
}
