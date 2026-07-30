/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_BOARD_SETTINGS,
  MIDDLE_SHRINK_MAX,
} from './boardSettings'
import { emptyMatchStats, recordCapture } from './matchStats'
import { regularRules } from './rules'
import {
  loadSession,
  saveSession,
  SESSION_STORAGE_KEY,
  SESSION_VERSION,
} from './sessionPersist'

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, String(value))
    },
    removeItem: (key) => {
      map.delete(key)
    },
    key: (index) => [...map.keys()][index] ?? null,
  }
}

describe('sessionPersist board settings', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
  })

  it('round-trips full BoardSettings', () => {
    saveSession({
      version: SESSION_VERSION,
      settings: DEFAULT_BOARD_SETTINGS,
      playerCount: 4,
      playUntilOneLeft: true,
      game: null,
      playerLastRolls: [],
      matchStats: emptyMatchStats(0),
    })
    const loaded = loadSession()
    expect(loaded?.settings).toEqual(DEFAULT_BOARD_SETTINGS)
  })

  it('defaults optional fields when omitted from stored JSON', () => {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        version: SESSION_VERSION,
        settings: {
          caseNumbers: 'normal',
          caseNumberShift: 1,
          homeColorCombo: 1,
          middleShrink: MIDDLE_SHRINK_MAX,
        },
        playerCount: 2,
        playUntilOneLeft: true,
        game: null,
        playerLastRolls: [],
      }),
    )
    const loaded = loadSession()
    expect(loaded?.settings.debugMode).toBe(false)
    expect(loaded?.settings.soundEnabled).toBe(true)
    expect(loaded?.settings.easyRoll).toBe(true)
    expect(loaded?.settings.animationSpeed).toBe(
      DEFAULT_BOARD_SETTINGS.animationSpeed,
    )
    expect(loaded?.settings.speedfast).toBe(false)
    expect(loaded?.settings.easyEntropy).toBe(false)
  })

  it('defaults speedfast to false when omitted', () => {
    expect(DEFAULT_BOARD_SETTINGS.speedfast).toBe(false)
  })

  it('defaults easyEntropy to false when omitted', () => {
    expect(DEFAULT_BOARD_SETTINGS.easyEntropy).toBe(false)
  })

  it('round-trips speedfast true', () => {
    saveSession({
      version: SESSION_VERSION,
      settings: { ...DEFAULT_BOARD_SETTINGS, speedfast: true },
      playerCount: 4,
      playUntilOneLeft: true,
      game: null,
      playerLastRolls: [],
      matchStats: emptyMatchStats(0),
    })
    expect(loadSession()?.settings.speedfast).toBe(true)
  })

  it('round-trips easyEntropy true', () => {
    saveSession({
      version: SESSION_VERSION,
      settings: { ...DEFAULT_BOARD_SETTINGS, easyEntropy: true },
      playerCount: 4,
      playUntilOneLeft: true,
      game: null,
      playerLastRolls: [],
      matchStats: emptyMatchStats(0),
    })
    expect(loadSession()?.settings.easyEntropy).toBe(true)
  })

  it('migrates missing easyEntropyStreak to zeros', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    const { easyEntropyStreak: _drop, ...withoutStreak } = game
    void _drop
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        version: SESSION_VERSION,
        settings: DEFAULT_BOARD_SETTINGS,
        playerCount: 2,
        playUntilOneLeft: true,
        game: withoutStreak,
        playerLastRolls: [null, null],
        matchStats: emptyMatchStats(2),
      }),
    )
    expect(loadSession()?.game?.easyEntropyStreak).toEqual([0, 0])
  })

  it('defaults matchStats when omitted and round-trips with a game', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        version: SESSION_VERSION,
        settings: DEFAULT_BOARD_SETTINGS,
        playerCount: 2,
        playUntilOneLeft: true,
        game,
        playerLastRolls: [null, null],
      }),
    )
    const loaded = loadSession()?.matchStats
    expect(loaded?.players).toEqual(emptyMatchStats(2).players)
    expect(typeof loaded?.startedAt).toBe('number')

    const matchStats = recordCapture(emptyMatchStats(2), 0, 1)
    saveSession({
      version: SESSION_VERSION,
      settings: DEFAULT_BOARD_SETTINGS,
      playerCount: 2,
      playUntilOneLeft: true,
      game,
      playerLastRolls: [null, null],
      matchStats,
    })
    expect(loadSession()?.matchStats).toEqual(matchStats)
  })
})
