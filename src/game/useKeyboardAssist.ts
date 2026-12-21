import { useCallback, useEffect, useRef, useState } from 'react'
import { isTypingTarget } from './fullscreen'
import { blurKeyboardPlayFocus } from './keyboardFocus'
import type { GameState } from './types'

export type KeyboardAssistModals = {
  settingsOpen: boolean
  rulesOpen: boolean
  aboutOpen: boolean
  quitConfirmOpen: boolean
  debugDiceOpen: boolean
  statsOpen: boolean
  historyOpen: boolean
}

export type UseKeyboardAssistOptions = {
  game: GameState | null
  needsDiceRoll: boolean
  modals: KeyboardAssistModals
  diePickerOpen: boolean
  setDiePickerOpen: (open: boolean) => void
  /** Select first playable when focusing moving phase (Tab / M back to game). */
  onFocusMovingPiece: (pieceIndex: number | null) => void
  firstPlayablePiece: (state: GameState) => number | null
}

function isModalOpen(modals: KeyboardAssistModals): boolean {
  return (
    modals.settingsOpen ||
    modals.rulesOpen ||
    modals.aboutOpen ||
    modals.quitConfirmOpen ||
    modals.debugDiceOpen ||
    modals.statsOpen ||
    modals.historyOpen
  )
}

/**
 * Keyboard-assist mode: enable on Tab / first key, toggle menu with M,
 * exit on pointer. Focus tokens bump only on enable / realm switch /
 * needsDiceRoll - not on every key (keeps the play tree light).
 */
export function useKeyboardAssist({
  game,
  needsDiceRoll,
  modals,
  diePickerOpen,
  setDiePickerOpen,
  onFocusMovingPiece,
  firstPlayablePiece,
}: UseKeyboardAssistOptions) {
  const [rollFocusToken, setRollFocusToken] = useState(0)
  const [pieceFocusToken, setPieceFocusToken] = useState(0)
  const [menuFocusToken, setMenuFocusToken] = useState(0)
  const [keyboardAssist, setKeyboardAssist] = useState(false)
  const [kbRealm, setKbRealm] = useState<'game' | 'menu'>('game')

  const keyboardAssistRef = useRef(false)
  keyboardAssistRef.current = keyboardAssist
  const kbRealmRef = useRef<'game' | 'menu'>('game')
  kbRealmRef.current = kbRealm
  const diePickerOpenRef = useRef(false)
  diePickerOpenRef.current = diePickerOpen

  const gameRef = useRef(game)
  gameRef.current = game
  const modalsRef = useRef(modals)
  modalsRef.current = modals
  const setDiePickerOpenRef = useRef(setDiePickerOpen)
  setDiePickerOpenRef.current = setDiePickerOpen
  const onFocusMovingPieceRef = useRef(onFocusMovingPiece)
  onFocusMovingPieceRef.current = onFocusMovingPiece
  const firstPlayablePieceRef = useRef(firstPlayablePiece)
  firstPlayablePieceRef.current = firstPlayablePiece

  const resetKeyboardAssist = useCallback(() => {
    setKeyboardAssist(false)
    setKbRealm('game')
  }, [])

  useEffect(() => {
    if (game !== null) return
    setKeyboardAssist(false)
    setKbRealm('game')
    setDiePickerOpen(false)
  }, [game, setDiePickerOpen])

  const modalOpen = isModalOpen(modals)

  useEffect(() => {
    if (!needsDiceRoll || !keyboardAssist) return
    if (modalOpen) return
    setRollFocusToken((n) => n + 1)
  }, [needsDiceRoll, keyboardAssist, modalOpen, game?.currentPlayer])

  useEffect(() => {
    const focusGame = () => {
      const g = gameRef.current
      if (!g) return
      if (g.phase === 'rolling') {
        setRollFocusToken((n) => n + 1)
      } else if (g.phase === 'moving') {
        const first = firstPlayablePieceRef.current(g)
        onFocusMovingPieceRef.current(first)
        setDiePickerOpenRef.current(false)
        setPieceFocusToken((n) => n + 1)
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isTypingTarget(event.target)) return
      if (
        event.key === 'Shift' ||
        event.key === 'Control' ||
        event.key === 'Alt' ||
        event.key === 'Meta' ||
        event.key === 'CapsLock'
      ) {
        return
      }

      const modalOpen = isModalOpen(modalsRef.current)

      if (event.key === 'Tab') {
        if (!keyboardAssistRef.current && !modalOpen) {
          if (event.repeat) return
          event.preventDefault()
          setKeyboardAssist(true)
          setKbRealm('game')
          focusGame()
        }
        return
      }

      if (
        keyboardAssistRef.current &&
        (event.key === 'm' || event.key === 'M') &&
        !modalOpen
      ) {
        if (event.repeat) return
        event.preventDefault()
        if (kbRealmRef.current === 'game') {
          setKbRealm('menu')
          setMenuFocusToken((n) => n + 1)
        } else {
          setKbRealm('game')
          focusGame()
        }
        return
      }

      // Already assisting: piece/dice handlers own navigation - no token bumps.
      if (keyboardAssistRef.current) return

      if (event.repeat) return
      setKeyboardAssist(true)
      if (modalOpen) return
      if (kbRealmRef.current === 'menu') return
      if (diePickerOpenRef.current) return
      focusGame()
    }

    const onPointerDown = () => {
      if (keyboardAssistRef.current) {
        blurKeyboardPlayFocus()
      }
      setKeyboardAssist(false)
      setKbRealm('game')
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [])

  return {
    keyboardAssist,
    kbRealm,
    rollFocusToken,
    pieceFocusToken,
    menuFocusToken,
    resetKeyboardAssist,
  }
}
