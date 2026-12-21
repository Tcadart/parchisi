import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { firstPlayableVisual } from './playableOrder'
import { regularRules } from './rules'
import type { GameState } from './types'
import {
  useKeyboardAssist,
  type UseKeyboardAssistOptions,
} from './useKeyboardAssist'

const closedModals = {
  settingsOpen: false,
  rulesOpen: false,
  aboutOpen: false,
  quitConfirmOpen: false,
  debugDiceOpen: false,
  statsOpen: false,
  historyOpen: false,
}

function firstPlayablePiece(state: GameState): number | null {
  const playable = new Set(
    regularRules.listLegalMoves(state).map((m) => m.pieceIndex),
  )
  return firstPlayableVisual(state, playable)
}

function rollingGame(): GameState {
  return regularRules.createInitialState(['se', 'nw'])
}

function movingGame(): GameState {
  return regularRules.rollDice(rollingGame(), [5, 3])
}

function options(
  overrides: Partial<UseKeyboardAssistOptions> = {},
): UseKeyboardAssistOptions {
  return {
    game: rollingGame(),
    needsDiceRoll: true,
    modals: { ...closedModals },
    diePickerOpen: false,
    setDiePickerOpen: vi.fn(),
    onFocusMovingPiece: vi.fn(),
    firstPlayablePiece,
    ...overrides,
  }
}

function dispatchKey(
  key: string,
  init: KeyboardEventInit = {},
): void {
  window.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, ...init }),
  )
}

describe('useKeyboardAssist', () => {
  let addSpy: ReturnType<typeof vi.spyOn>
  let removeSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    addSpy = vi.spyOn(window, 'addEventListener')
    removeSpy = vi.spyOn(window, 'removeEventListener')
  })

  afterEach(() => {
    addSpy.mockRestore()
    removeSpy.mockRestore()
  })

  it('enables assist and bumps roll focus on Tab while rolling', () => {
    const { result } = renderHook(() => useKeyboardAssist(options()))
    expect(result.current.keyboardAssist).toBe(false)
    expect(result.current.rollFocusToken).toBe(0)

    act(() => dispatchKey('Tab'))

    expect(result.current.keyboardAssist).toBe(true)
    expect(result.current.kbRealm).toBe('game')
    expect(result.current.rollFocusToken).toBeGreaterThan(0)
  })

  it('enables assist once on a normal key and does not bump tokens further', () => {
    const { result } = renderHook(() =>
      useKeyboardAssist(options({ game: movingGame(), needsDiceRoll: false })),
    )

    act(() => dispatchKey('a'))
    expect(result.current.keyboardAssist).toBe(true)
    const pieceToken = result.current.pieceFocusToken
    const rollToken = result.current.rollFocusToken
    expect(pieceToken).toBeGreaterThan(0)

    act(() => {
      dispatchKey('ArrowLeft')
      dispatchKey('ArrowRight')
      dispatchKey('Enter')
      dispatchKey('x')
    })

    expect(result.current.pieceFocusToken).toBe(pieceToken)
    expect(result.current.rollFocusToken).toBe(rollToken)
  })

  it('ignores key repeat for assist enable and token bumps', () => {
    const { result } = renderHook(() => useKeyboardAssist(options()))

    act(() => dispatchKey('Tab', { repeat: true }))
    expect(result.current.keyboardAssist).toBe(false)
    expect(result.current.rollFocusToken).toBe(0)

    act(() => dispatchKey('a', { repeat: true }))
    expect(result.current.keyboardAssist).toBe(false)
  })

  it('toggles menu realm with M and bumps menu focus once', () => {
    const { result } = renderHook(() => useKeyboardAssist(options()))

    act(() => dispatchKey('Tab'))
    expect(result.current.keyboardAssist).toBe(true)

    act(() => dispatchKey('m'))
    expect(result.current.kbRealm).toBe('menu')
    expect(result.current.menuFocusToken).toBe(1)

    const menuToken = result.current.menuFocusToken
    act(() => dispatchKey('m', { repeat: true }))
    expect(result.current.kbRealm).toBe('menu')
    expect(result.current.menuFocusToken).toBe(menuToken)

    act(() => dispatchKey('M'))
    expect(result.current.kbRealm).toBe('game')
    expect(result.current.rollFocusToken).toBeGreaterThan(0)
  })

  it('disables assist on pointerdown', () => {
    const { result } = renderHook(() => useKeyboardAssist(options()))
    act(() => dispatchKey('Tab'))
    expect(result.current.keyboardAssist).toBe(true)

    act(() => {
      window.dispatchEvent(new Event('pointerdown'))
    })
    expect(result.current.keyboardAssist).toBe(false)
    expect(result.current.kbRealm).toBe('game')
  })

  it('attaches window listeners once across game updates', () => {
    const { rerender } = renderHook(
      (props: UseKeyboardAssistOptions) => useKeyboardAssist(props),
      { initialProps: options() },
    )

    const keydownAdds = () =>
      addSpy.mock.calls.filter(
        (c: unknown[]) => c[0] === 'keydown',
      ).length

    const afterMount = keydownAdds()
    expect(afterMount).toBeGreaterThanOrEqual(1)

    rerender(options({ game: movingGame(), needsDiceRoll: false }))
    rerender(
      options({
        game: rollingGame(),
        needsDiceRoll: true,
        modals: { ...closedModals, settingsOpen: true },
      }),
    )

    expect(keydownAdds()).toBe(afterMount)
  })

  it('clears assist when game becomes null', () => {
    const setDiePickerOpen = vi.fn()
    const { result, rerender } = renderHook(
      (props: UseKeyboardAssistOptions) => useKeyboardAssist(props),
      {
        initialProps: options({ setDiePickerOpen }),
      },
    )

    act(() => dispatchKey('Tab'))
    expect(result.current.keyboardAssist).toBe(true)

    act(() => {
      rerender(options({ game: null, setDiePickerOpen, needsDiceRoll: false }))
    })

    expect(result.current.keyboardAssist).toBe(false)
    expect(setDiePickerOpen).toHaveBeenCalledWith(false)
  })

  it('bumps roll focus when needsDiceRoll becomes true while assist is on', () => {
    const { result, rerender } = renderHook(
      (props: UseKeyboardAssistOptions) => useKeyboardAssist(props),
      {
        initialProps: options({ needsDiceRoll: false }),
      },
    )

    act(() => dispatchKey('Tab'))
    // Tab with rolling game + needsDiceRoll false still enables; focusGame bumps if rolling
    const before = result.current.rollFocusToken

    act(() => {
      rerender(options({ needsDiceRoll: true, game: rollingGame() }))
    })
    // Ensure assist stays on after rerender
    expect(result.current.keyboardAssist).toBe(true)
    expect(result.current.rollFocusToken).toBeGreaterThan(before)
  })

  it('exposes resetKeyboardAssist for new/start game', () => {
    const { result } = renderHook(() => useKeyboardAssist(options()))
    act(() => dispatchKey('Tab'))
    act(() => dispatchKey('m'))
    expect(result.current.keyboardAssist).toBe(true)
    expect(result.current.kbRealm).toBe('menu')

    act(() => {
      result.current.resetKeyboardAssist()
    })
    expect(result.current.keyboardAssist).toBe(false)
    expect(result.current.kbRealm).toBe('game')
  })
})
