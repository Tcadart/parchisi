/** Sound effect ids keyed to files under /public/sounds. */
export type SoundId =
  | 'rollingDice'
  | 'yourTurn'
  | 'firework'
  | 'buttonClick'
  | 'capture'
  | 'hoHoHo'
  | 'hallelujah'
  | 'plus10Bonus'
  | 'brokenBlockade'

const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`

const SOUND_URLS: Record<SoundId, string> = {
  rollingDice: asset('sounds/rolling-dice1.wav'),
  yourTurn: asset('sounds/your-turn3.wav'),
  firework: asset('sounds/firework.wav'),
  buttonClick: asset('sounds/simple-tick.wav'),
  capture: asset('sounds/demoniac-laught2.wav'),
  hoHoHo: asset('sounds/ho-ho-ho.wav'),
  hallelujah: asset('sounds/hallelujah-success.mp3'),
  plus10Bonus: asset('sounds/plus10-bonus.wav'),
  brokenBlockade: asset('sounds/broken-blockade.wav'),
}

/** Soften Web Audio start clicks (especially after mobile tab resume). */
const FADE_IN_SEC = 0.008

let soundEnabled = true
let lastPlay: { id: SoundId; at: number } | null = null
let audioCtx: AudioContext | null = null
let visibilityHooked = false
const bufferCache = new Map<string, AudioBuffer>()
const bufferLoading = new Map<string, Promise<AudioBuffer>>()

/** Keep in sync with board settings (`soundEnabled`). */
export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled
}

function pageIsHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden'
}

function hookVisibilitySuspend(): void {
  if (visibilityHooked || typeof document === 'undefined') return
  visibilityHooked = true
  document.addEventListener('visibilitychange', () => {
    if (!audioCtx) return
    if (document.visibilityState === 'hidden' && audioCtx.state === 'running') {
      void audioCtx.suspend()
    }
  })
}

/** Resume (or create) AudioContext during a user gesture so delayed SFX can play. */
function unlockAudioContext(): AudioContext | null {
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!AC) return null
  if (!audioCtx) audioCtx = new AC()
  hookVisibilitySuspend()
  if (audioCtx.state === 'suspended') void audioCtx.resume()
  return audioCtx
}

function loadBuffer(
  ctx: AudioContext,
  url: string,
): Promise<AudioBuffer> {
  const cached = bufferCache.get(url)
  if (cached) return Promise.resolve(cached)
  let pending = bufferLoading.get(url)
  if (!pending) {
    pending = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`sound fetch ${res.status}`)
        return res.arrayBuffer()
      })
      .then((data) => ctx.decodeAudioData(data.slice(0)))
      .then((buf) => {
        bufferCache.set(url, buf)
        bufferLoading.delete(url)
        return buf
      })
      .catch((err) => {
        bufferLoading.delete(url)
        throw err
      })
    bufferLoading.set(url, pending)
  }
  return pending
}

function playViaElement(url: string): void {
  const audio = new Audio(url)
  void audio.play().catch(() => {
    /* Autoplay or missing file - ignore */
  })
}

function startBuffer(ctx: AudioContext, buffer: AudioBuffer): void {
  const src = ctx.createBufferSource()
  src.buffer = buffer
  const gain = ctx.createGain()
  const t0 = ctx.currentTime
  gain.gain.setValueAtTime(0, t0)
  gain.gain.linearRampToValueAtTime(1, t0 + FADE_IN_SEC)
  src.connect(gain)
  gain.connect(ctx.destination)
  src.start()
}

/** Play a one-shot SFX when sound is enabled. Overlaps are allowed. */
export function playSound(id: SoundId): void {
  if (!soundEnabled) return
  // Avoid cracks / delayed cues when the phone tab is backgrounded.
  if (pageIsHidden()) return
  // Collapse Strict Mode’s double effect invoke in dev.
  const now = performance.now()
  if (lastPlay && lastPlay.id === id && now - lastPlay.at < 50) return
  lastPlay = { id, at: now }

  const url = SOUND_URLS[id]
  const ctx = unlockAudioContext()
  if (!ctx) {
    playViaElement(url)
    return
  }

  void loadBuffer(ctx, url)
    .then(async (buffer) => {
      if (pageIsHidden()) return
      if (ctx.state === 'suspended') await ctx.resume()
      if (pageIsHidden()) return
      startBuffer(ctx, buffer)
    })
    .catch(() => {
      if (pageIsHidden()) return
      playViaElement(url)
    })
}
