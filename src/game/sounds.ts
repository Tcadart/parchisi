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

const SOUND_URLS: Record<SoundId, string> = {
  rollingDice: '/sounds/rolling-dice1.wav',
  yourTurn: '/sounds/your-turn3.wav',
  firework: '/sounds/firework.wav',
  buttonClick: '/sounds/simple-tick.wav',
  capture: '/sounds/demoniac-laught2.wav',
  hoHoHo: '/sounds/ho-ho-ho.mp3',
  hallelujah: '/sounds/hallelujah-success.mp3',
  plus10Bonus: '/sounds/plus10-bonus.wav',
}

let soundEnabled = true
let lastPlay: { id: SoundId; at: number } | null = null

/** Keep in sync with board settings (`soundEnabled`). */
export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled
}

/** Play a one-shot SFX when sound is enabled. Overlaps are allowed. */
export function playSound(id: SoundId): void {
  if (!soundEnabled) return
  // Collapse Strict Mode’s double effect invoke in dev.
  const now = performance.now()
  if (lastPlay && lastPlay.id === id && now - lastPlay.at < 50) return
  lastPlay = { id, at: now }
  const audio = new Audio(SOUND_URLS[id])
  void audio.play().catch(() => {
    /* Autoplay or missing file — ignore */
  })
}
