import { useEffect, useRef, useState } from 'react'
import AboutBox from './components/AboutBox'
import AppCredit from './components/AppCredit'
import Board from './components/Board'
import ClusterStateDebugMenu from './components/ClusterStateDebugMenu'
import DebugDicePicker from './components/DebugDicePicker'
import DialogWindow from './components/DialogWindow'
import FinishFireworks from './components/FinishFireworks'
import FullscreenToggle from './components/FullscreenToggle'
import KeyboardAssistHints from './components/KeyboardAssistHints'
import PlayerDice from './components/PlayerDice'
import RulesInfo from './components/RulesInfo'
import SettingsBox from './components/SettingsBox'
import SetupScreen from './components/SetupScreen'
import ToolbarMenu from './components/ToolbarMenu'
import WinScreen from './components/WinScreen'
import {
  DEFAULT_BOARD_SETTINGS,
  type BoardSettings,
} from './game/boardSettings'
import type { PlayerColor } from './game/constants'
import { isTypingTarget } from './game/fullscreen'
import { blurKeyboardPlayFocus } from './game/keyboardFocus'
import {
  seatColorsForCombo,
  type HomeSeat,
} from './game/homeSeats'
import { seatsForPlayerCount } from './game/pieceLayout'
import {
  firstPlayableVisual,
  selectionAfterMove,
} from './game/playableOrder'
import {
  applyDoublesPenalty,
  CAPTURE_BONUS,
  FINISH_BONUS,
  forcedBlockadeBreakMove,
  forcedNestExitMove,
  getRules,
  isDoublesPenaltyPending,
} from './game/rules'
import {
  loadSession,
  saveSession,
  SESSION_VERSION,
  type PersistedSession,
} from './game/sessionPersist'
import { playSound, setSoundEnabled } from './game/sounds'
import type { GameState, LegalMove } from './game/types'

const rules = getRules('regular')
const ROLL_ANIM_MS = 300
/** Pause after an unplayable roll so the faces are readable before the next seat. */
const UNPLAYABLE_ROLL_PAUSE_MS = 500
/** Match `.cluster-badge--flash` / piece-playable-flash duration. */
const DOUBLES_BADGE_FLASH_MS = 400
/** Nest-return glide after 3rd-doubles penalty is applied. */
const DOUBLES_PENALTY_NEST_MS = 550
/** Match `broken-blockade.wav` length; auto blockade break moves after the cue. */
const BROKEN_BLOCKADE_MS = 1260

const CORNER_SEATS: HomeSeat[] = ['nw', 'ne', 'sw', 'se']

/** Load session once so lazy useState initializers share the same snapshot. */
let bootSession: PersistedSession | null | undefined
function getBootSession(): PersistedSession | null {
  if (bootSession === undefined) {
    bootSession = loadSession()
  }
  return bootSession
}

function posKey(to: LegalMove['to']): string {
  switch (to.kind) {
    case 'nest':
      return 'nest'
    case 'finished':
      return 'finished'
    case 'track':
      return `track:${to.index}`
    case 'home':
      return `home:${to.index}`
  }
}

/** Collapse moves that differ only by which die index (e.g. doubles). */
function uniqueMoves(moves: LegalMove[]): LegalMove[] {
  const seen = new Map<string, LegalMove>()
  for (const m of moves) {
    const key = `${m.pieceIndex}:${m.value}:${posKey(m.to)}`
    if (!seen.has(key)) seen.set(key, m)
  }
  return [...seen.values()]
}

function uniqueMovesForPiece(
  state: GameState,
  pieceIndex: number,
): LegalMove[] {
  return uniqueMoves(
    rules.listLegalMoves(state).filter((m) => m.pieceIndex === pieceIndex),
  )
}

function playablePieceSet(state: GameState): Set<number> {
  return new Set(rules.listLegalMoves(state).map((m) => m.pieceIndex))
}

function firstPlayablePiece(state: GameState): number | null {
  return firstPlayableVisual(state, playablePieceSet(state))
}

function App() {
  const [settings, setSettings] = useState<BoardSettings>(
    () => getBootSession()?.settings ?? DEFAULT_BOARD_SETTINGS,
  )
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [quitConfirmOpen, setQuitConfirmOpen] = useState(false)
  const [debugDiceOpen, setDebugDiceOpen] = useState(false)
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(
    () => getBootSession()?.playerCount ?? 4,
  )
  const [playUntilOneLeft, setPlayUntilOneLeft] = useState(
    () => getBootSession()?.playUntilOneLeft ?? true,
  )
  const [game, setGame] = useState<GameState | null>(
    () => getBootSession()?.game ?? null,
  )
  const [playerLastRolls, setPlayerLastRolls] = useState<
    ([number, number] | null)[]
  >(() => getBootSession()?.playerLastRolls ?? [])
  const [selectedPieceIndex, setSelectedPieceIndex] = useState<number | null>(
    () => {
      const g = getBootSession()?.game ?? null
      return g?.phase === 'moving' ? firstPlayablePiece(g) : null
    },
  )
  const [rollFocusToken, setRollFocusToken] = useState(0)
  const [pieceFocusToken, setPieceFocusToken] = useState(0)
  const [menuFocusToken, setMenuFocusToken] = useState(0)
  const [keyboardAssist, setKeyboardAssist] = useState(false)
  const [kbRealm, setKbRealm] = useState<'game' | 'menu'>('game')
  const [diePickerOpen, setDiePickerOpen] = useState(false)
  const keyboardAssistRef = useRef(false)
  keyboardAssistRef.current = keyboardAssist
  const kbRealmRef = useRef<'game' | 'menu'>('game')
  kbRealmRef.current = kbRealm
  const diePickerOpenRef = useRef(false)
  diePickerOpenRef.current = diePickerOpen
  const [isRollingAnim, setIsRollingAnim] = useState(false)
  const [isPieceAnim, setIsPieceAnim] = useState(false)
  const [playableFlashId, setPlayableFlashId] = useState(0)
  const [doublesBadgeFlashId, setDoublesBadgeFlashId] = useState(0)
  const [rollingPlayerIndex, setRollingPlayerIndex] = useState<number | null>(
    null,
  )
  /** Locks input after an unplayable roll while we still show that seat's faces. */
  const [rollHandoffLock, setRollHandoffLock] = useState(false)
  const [finishBurst, setFinishBurst] = useState<{
    id: number
    color: PlayerColor
    shotCount: 1 | 3
  } | null>(null)
  /** Hide win popup until finish fireworks (incl. pre-burst handoff) complete. */
  const [holdWinScreen, setHoldWinScreen] = useState(false)
  const rollTimerRef = useRef<number | null>(null)
  const pendingFinishRef = useRef<{
    color: PlayerColor
    shotCount: 1 | 3
  } | null>(null)
  const finishBurstIdRef = useRef(0)
  /** Bumped when a roll is taken (or game reset); your-turn plays once per id. */
  const rollOpportunityRef = useRef(0)
  const playedRollOpportunityRef = useRef<number | null>(null)
  const resolvingDoublesPenaltyRef = useRef(false)
  const resolvingBreakTelegraphRef = useRef(false)
  /** Piece highlighted during auto blockade-break cue (input locked). */
  const [breakTelegraphPiece, setBreakTelegraphPiece] = useState<number | null>(
    null,
  )

  useEffect(() => {
    return () => {
      if (rollTimerRef.current !== null) {
        window.clearTimeout(rollTimerRef.current)
      }
    }
  }, [])

  setSoundEnabled(settings.soundEnabled)

  useEffect(() => {
    saveSession({
      version: SESSION_VERSION,
      settings,
      playerCount,
      playUntilOneLeft,
      game,
      playerLastRolls,
    })
  }, [settings, playerCount, playUntilOneLeft, game, playerLastRolls])

  // Only when the player must roll (green arrow), after anim/UI settles — once per roll.
  const needsDiceRoll =
    game !== null &&
    game.phase === 'rolling' &&
    !isRollingAnim &&
    !isPieceAnim &&
    !rollHandoffLock &&
    !debugDiceOpen

  useEffect(() => {
    if (!needsDiceRoll) return
    const opportunity = rollOpportunityRef.current
    const t = window.setTimeout(() => {
      if (playedRollOpportunityRef.current === opportunity) return
      playedRollOpportunityRef.current = opportunity
      playSound('yourTurn')
    }, 120)
    return () => window.clearTimeout(t)
  }, [needsDiceRoll])

  useEffect(() => {
    if (!needsDiceRoll || !keyboardAssist) return
    if (settingsOpen || rulesOpen || aboutOpen || quitConfirmOpen) return
    setRollFocusToken((n) => n + 1)
  }, [
    needsDiceRoll,
    keyboardAssist,
    settingsOpen,
    rulesOpen,
    aboutOpen,
    quitConfirmOpen,
    game?.currentPlayer,
  ])

  useEffect(() => {
    if (game === null) {
      setKeyboardAssist(false)
      setKbRealm('game')
      setDiePickerOpen(false)
      return
    }

    const modalOpen =
      settingsOpen || rulesOpen || aboutOpen || quitConfirmOpen || debugDiceOpen

    const focusGame = () => {
      if (game.phase === 'rolling') {
        setRollFocusToken((n) => n + 1)
      } else if (game.phase === 'moving') {
        const first = firstPlayablePiece(game)
        if (first !== null) setSelectedPieceIndex(first)
        setDiePickerOpen(false)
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

      if (event.key === 'Tab') {
        if (!keyboardAssistRef.current && !modalOpen) {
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

      setKeyboardAssist(true)
      if (modalOpen) return
      if (kbRealmRef.current === 'menu') return
      if (diePickerOpenRef.current) return
      if (game.phase === 'rolling') {
        setRollFocusToken((n) => n + 1)
      } else if (game.phase === 'moving') {
        setPieceFocusToken((n) => n + 1)
      }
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
  }, [
    game,
    settingsOpen,
    rulesOpen,
    aboutOpen,
    quitConfirmOpen,
    debugDiceOpen,
  ])

  const seatColors = seatColorsForCombo(settings.homeColorCombo)
  const inputLocked =
    isRollingAnim ||
    isPieceAnim ||
    rollHandoffLock ||
    debugDiceOpen ||
    breakTelegraphPiece !== null
  const legal =
    game && game.phase === 'moving' && !inputLocked
      ? rules.listLegalMoves(game)
      : []
  const playablePieceIndexes = new Set(legal.map((m) => m.pieceIndex))
  const playableDieValues = new Map<number, number[]>()
  for (const move of legal) {
    const existing = playableDieValues.get(move.pieceIndex)
    if (existing) {
      if (!existing.includes(move.value)) existing.push(move.value)
    } else {
      playableDieValues.set(move.pieceIndex, [move.value])
    }
  }
  for (const values of playableDieValues.values()) {
    values.sort((a, b) => a - b)
  }
  const pickerMoves =
    selectedPieceIndex === null || game === null
      ? []
      : uniqueMovesForPiece(game, selectedPieceIndex)

  const showPlayable =
    game !== null && game.phase === 'moving' && !inputLocked
  const playableForUi =
    breakTelegraphPiece !== null
      ? new Set([breakTelegraphPiece])
      : showPlayable
        ? playablePieceIndexes
        : new Set<number>()
  const dieValuesForUi = showPlayable
    ? playableDieValues
    : new Map<number, number[]>()
  const selectedForUi =
    breakTelegraphPiece !== null
      ? breakTelegraphPiece
      : showPlayable
        ? selectedPieceIndex
        : null
  const pickerForUi =
    showPlayable && diePickerOpen && pickerMoves.length > 1
      ? pickerMoves
      : []
  const easyRollActive =
    settings.easyRoll &&
    game !== null &&
    game.phase === 'rolling' &&
    !inputLocked

  const winnerColor =
    game !== null && game.winner !== null
      ? seatColors[game.seats[game.winner]]
      : null
  const standings =
    game !== null && game.phase === 'won'
      ? game.finishOrder.map((i) => seatColors[game.seats[i]])
      : []

  function clearRollTimer() {
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current)
      rollTimerRef.current = null
    }
    setRollHandoffLock(false)
    setBreakTelegraphPiece(null)
    resolvingDoublesPenaltyRef.current = false
    resolvingBreakTelegraphRef.current = false
  }

  function triggerFinishFireworks(color: PlayerColor, shotCount: 1 | 3) {
    finishBurstIdRef.current += 1
    setFinishBurst({ id: finishBurstIdRef.current, color, shotCount })
  }

  function handlePieceAnimChange(animating: boolean) {
    setIsPieceAnim(animating)
    if (!animating && pendingFinishRef.current) {
      const pending = pendingFinishRef.current
      pendingFinishRef.current = null
      triggerFinishFireworks(pending.color, pending.shotCount)
    }
  }

  /** Apply one move; keep the same piece selected when it still has a spend. */
  function applyPlayerMove(state: GameState, move: LegalMove) {
    const next = rules.applyMove(state, move)
    // Lock before setGame so chained auto-moves (break → nest exit) wait for anim.
    setIsPieceAnim(true)
    setGame(next)
    setDiePickerOpen(false)
    setSelectedPieceIndex(
      next.phase === 'moving'
        ? selectionAfterMove(next, playablePieceSet(next), move.pieceIndex)
        : null,
    )
    if (move.value === CAPTURE_BONUS) {
      playSound('hallelujah')
    }
    if (move.value === FINISH_BONUS) {
      playSound('plus10Bonus')
    }
    if (move.to.kind === 'finished') {
      const colorFinished = next.finishOrder.length > state.finishOrder.length
      pendingFinishRef.current = {
        color: seatColors[state.seats[move.playerIndex]],
        shotCount: colorFinished ? 3 : 1,
      }
      if (next.phase === 'won') setHoldWinScreen(true)
    }
  }

  /**
   * Forced doubles blockade break (single blockade): highlight + broken-blockade cue,
   * then move when the sound ends.
   */
  function beginForcedBlockadeBreak(state: GameState): boolean {
    const forced = forcedBlockadeBreakMove(state)
    if (!forced) return false
    if (resolvingBreakTelegraphRef.current) return true
    resolvingBreakTelegraphRef.current = true
    setBreakTelegraphPiece(forced.pieceIndex)
    setSelectedPieceIndex(forced.pieceIndex)
    setDiePickerOpen(false)
    setPlayableFlashId((n) => n + 1)
    playSound('brokenBlockade')
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current)
    }
    rollTimerRef.current = window.setTimeout(() => {
      rollTimerRef.current = null
      setBreakTelegraphPiece(null)
      resolvingBreakTelegraphRef.current = false
      applyPlayerMove(state, forced)
    }, BROKEN_BLOCKADE_MS)
    return true
  }

  /** Forced nest exit (single 5 or sum-to-5) is auto-played (no piece click). */
  function applyForcedNestExit(state: GameState): boolean {
    const forced = forcedNestExitMove(state)
    if (!forced) return false
    applyPlayerMove(state, forced)
    return true
  }

  // After roll (or session restore): auto-break / auto-enter when forced.
  useEffect(() => {
    if (!game || game.phase !== 'moving' || isRollingAnim || isPieceAnim) return
    if (isDoublesPenaltyPending(game)) return
    if (resolvingBreakTelegraphRef.current || breakTelegraphPiece !== null)
      return
    if (beginForcedBlockadeBreak(game)) return
    applyForcedNestExit(game)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run when game/anim flags change
  }, [game, isRollingAnim, isPieceAnim, breakTelegraphPiece])

  // Session restore: resolve pending 3rd-doubles if idle.
  useEffect(() => {
    if (!game || isRollingAnim || isPieceAnim || rollHandoffLock) return
    if (!isDoublesPenaltyPending(game)) return
    beginDoublesPenaltySequence(game)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- idle pending only
  }, [game, isRollingAnim, isPieceAnim, rollHandoffLock])

  // If a finish move never started a piece animation, still burst shortly after.
  useEffect(() => {
    if (!pendingFinishRef.current) return
    const t = window.setTimeout(() => {
      if (!pendingFinishRef.current || isPieceAnim) return
      const pending = pendingFinishRef.current
      pendingFinishRef.current = null
      triggerFinishFireworks(pending.color, pending.shotCount)
    }, 100)
    return () => window.clearTimeout(t)
  }, [game, isPieceAnim])

  function beginDoublesPenaltySequence(pending: GameState) {
    if (resolvingDoublesPenaltyRef.current) return
    if (!isDoublesPenaltyPending(pending)) return
    resolvingDoublesPenaltyRef.current = true
    setRollHandoffLock(true)
    setDoublesBadgeFlashId((n) => n + 1)
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current)
      rollTimerRef.current = null
    }
    rollTimerRef.current = window.setTimeout(() => {
      const penalized = applyDoublesPenalty(pending)
      setGame(penalized)
      resolvingDoublesPenaltyRef.current = false
      rollTimerRef.current = window.setTimeout(() => {
        rollTimerRef.current = null
        setRollHandoffLock(false)
      }, DOUBLES_PENALTY_NEST_MS)
    }, DOUBLES_BADGE_FLASH_MS)
  }

  function startGame() {
    clearRollTimer()
    const seats = seatsForPlayerCount(playerCount)
    setSelectedPieceIndex(null)
    setDiePickerOpen(false)
    setKeyboardAssist(false)
    setKbRealm('game')
    setIsRollingAnim(false)
    setIsPieceAnim(false)
    setRollingPlayerIndex(null)
    setPlayerLastRolls(seats.map(() => null))
    pendingFinishRef.current = null
    setFinishBurst(null)
    setHoldWinScreen(false)
    rollOpportunityRef.current += 1
    playedRollOpportunityRef.current = null
    setGame(
      rules.createInitialState(
        seats,
        playUntilOneLeft ? 'untilOneLeft' : 'firstWins',
      ),
    )
  }

  function newGame() {
    clearRollTimer()
    setQuitConfirmOpen(false)
    setDebugDiceOpen(false)
    setSelectedPieceIndex(null)
    setDiePickerOpen(false)
    setKeyboardAssist(false)
    setKbRealm('game')
    setIsRollingAnim(false)
    setIsPieceAnim(false)
    setRollingPlayerIndex(null)
    setPlayerLastRolls([])
    pendingFinishRef.current = null
    setFinishBurst(null)
    setHoldWinScreen(false)
    rollOpportunityRef.current += 1
    playedRollOpportunityRef.current = null
    setGame(null)
  }

  function applyRoll(roll?: [number, number]) {
    if (!game || game.phase !== 'rolling') return
    if (isRollingAnim || isPieceAnim || rollHandoffLock) return

    const next = rules.rollDice(game, roll)
    const playerIndex = game.currentPlayer
    const penaltyPending = isDoublesPenaltyPending(next)
    const canPlay = next.phase === 'moving' && !penaltyPending
    rollOpportunityRef.current += 1
    // Play during the click gesture (not after roll/badge timers) so autoplay allows it.
    playSound('rollingDice')
    if (penaltyPending) playSound('hoHoHo')
    setSelectedPieceIndex(null)
    setDiePickerOpen(false)
    setRollingPlayerIndex(playerIndex)
    setIsRollingAnim(true)
    // Show faces during tumble (including pending 3rd-doubles penalty).
    if (canPlay || penaltyPending) setGame(next)
    setPlayerLastRolls((prev) => {
      const copy = [...prev]
      copy[playerIndex] = next.lastRoll
      return copy
    })
    clearRollTimer()
    rollTimerRef.current = window.setTimeout(() => {
      setIsRollingAnim(false)
      if (penaltyPending) {
        setRollingPlayerIndex(null)
        beginDoublesPenaltySequence(next)
        return
      }
      if (canPlay) {
        setRollingPlayerIndex(null)
        rollTimerRef.current = null
        if (!forcedBlockadeBreakMove(next) && !forcedNestExitMove(next)) {
          setSelectedPieceIndex(firstPlayablePiece(next))
          setDiePickerOpen(false)
          setPlayableFlashId((n) => n + 1)
        }
        return
      }
      // Keep rollingPlayerIndex so faces stay visible (not wiped to "?") during pause.
      setRollHandoffLock(true)
      rollTimerRef.current = window.setTimeout(() => {
        rollTimerRef.current = null
        setRollingPlayerIndex(null)
        setRollHandoffLock(false)
        setGame(next)
      }, UNPLAYABLE_ROLL_PAUSE_MS)
    }, ROLL_ANIM_MS)
  }

  function handleRoll() {
    if (!game || game.phase !== 'rolling' || inputLocked) return
    if (settings.debugMode) {
      setDebugDiceOpen(true)
      return
    }
    applyRoll()
  }

  function handleDebugRollConfirm(roll: [number, number]) {
    setDebugDiceOpen(false)
    applyRoll(roll)
  }

  function handlePieceSelect(pieceIndex: number) {
    if (!game || game.phase !== 'moving' || inputLocked) return
    if (!playablePieceIndexes.has(pieceIndex)) return
    if (pieceIndex !== selectedPieceIndex) playSound('buttonClick')
    setSelectedPieceIndex(pieceIndex)
    setDiePickerOpen(false)
  }

  function handlePieceClick(pieceIndex: number) {
    if (!game || game.phase !== 'moving' || inputLocked) return
    if (!playablePieceIndexes.has(pieceIndex)) return
    const unique = uniqueMovesForPiece(game, pieceIndex)
    if (unique.length === 1) {
      handlePickMove(unique[0]!)
      return
    }
    playSound('buttonClick')
    setSelectedPieceIndex(pieceIndex)
    setDiePickerOpen(true)
  }

  function handleBoardEscape() {
    if (diePickerOpen) {
      setDiePickerOpen(false)
      return
    }
    setSelectedPieceIndex(null)
  }

  function handleClearSelection() {
    setSelectedPieceIndex(null)
    setDiePickerOpen(false)
  }

  function handlePickMove(move: LegalMove) {
    if (!game || inputLocked) return
    playSound('buttonClick')
    applyPlayerMove(game, move)
  }

  function displayRoll(playerIndex: number): [number, number] | null {
    if (!game) return null
    return playerLastRolls[playerIndex] ?? null
  }

  function renderSeatDice(seat: HomeSeat) {
    if (!game || game.phase === 'won') return null
    const playerIndex = game.seats.indexOf(seat)
    if (playerIndex === -1) return null

    const finished = rules.hasWon(game, playerIndex)
    const isActive = !finished && playerIndex === game.currentPlayer
    const color = seatColors[seat]
    const lastRoll = displayRoll(playerIndex)
    // Keep the roller undimmed through tumble and the unplayable-roll pause.
    const showingThisRoll = rollingPlayerIndex === playerIndex
    const isThisRolling = isRollingAnim && showingThisRoll
    // Grey out a prior turn's faces until this seat is mid-tumble or moving.
    const dimPrevious =
      lastRoll !== null &&
      !showingThisRoll &&
      !(isActive && game.phase === 'moving')

    return (
      <PlayerDice
        key={seat}
        seat={seat}
        color={color}
        playerNumber={playerIndex + 1}
        isActive={isActive}
        finished={finished}
        phase={game.phase}
        lastRoll={lastRoll}
        remainingDice={game.remainingDice}
        showSpent={isActive && game.phase === 'moving' && !isThisRolling}
        dimPrevious={dimPrevious}
        consecutiveDoubles={isActive ? game.consecutiveDoubles : 0}
        doublesBadgeFlashId={isActive ? doublesBadgeFlashId : 0}
        isRolling={isThisRolling}
        holdLastRoll={rollHandoffLock && showingThisRoll}
        allowRoll={!inputLocked}
        rollFocusToken={isActive ? rollFocusToken : 0}
        onRoll={handleRoll}
      />
    )
  }

  const playing = game !== null
  const appClass = [
    'app',
    playing ? 'app--playing' : '',
    keyboardAssist ? 'app--keyboard-assist' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={appClass}>
      <div className="app-toolbar">
        <FullscreenToggle />
        <ToolbarMenu
          canLeave={playing}
          focusToken={menuFocusToken}
          onRules={() => setRulesOpen(true)}
          onSettings={() => setSettingsOpen(true)}
          onAbout={() => setAboutOpen(true)}
          onLeave={() => setQuitConfirmOpen(true)}
        />
      </div>

      <AppCredit />

      <h1>Parchisi</h1>

      {game === null ? (
        <SetupScreen
          playerCount={playerCount}
          onPlayerCountChange={setPlayerCount}
          playUntilOneLeft={playUntilOneLeft}
          onPlayUntilOneLeftChange={setPlayUntilOneLeft}
          onStart={startGame}
        />
      ) : (
        <div className="play-area">
          <div className="board-middle">
            <div className="board-frame">
              <Board
                caseNumbers={settings.caseNumbers}
                caseNumberShift={settings.caseNumberShift}
                homeColorCombo={settings.homeColorCombo}
                middleShrink={settings.middleShrink}
                animationSpeed={settings.animationSpeed}
                game={game}
                playablePieceIndexes={playableForUi}
                playableDieValues={dieValuesForUi}
                playableFlashId={playableFlashId}
                selectedPieceIndex={selectedForUi}
                pickerMoves={pickerForUi}
                onPieceClick={handlePieceClick}
                onPieceSelect={handlePieceSelect}
                onPickMove={handlePickMove}
                onEscape={handleBoardEscape}
                onClearSelection={handleClearSelection}
                onPieceAnimChange={handlePieceAnimChange}
                onCaptureBurst={() => playSound('capture')}
                easyRollActive={easyRollActive}
                onEasyRoll={handleRoll}
                easyPieceHit={settings.easyRoll}
                focusToken={pieceFocusToken}
                keyboardAssist={keyboardAssist}
              />
              <div className="board-dice" aria-label="Player dice">
                {CORNER_SEATS.map((seat) => renderSeatDice(seat))}
              </div>
              {keyboardAssist ? <KeyboardAssistHints /> : null}
              {finishBurst ? (
                <FinishFireworks
                  key={finishBurst.id}
                  color={finishBurst.color}
                  shotCount={finishBurst.shotCount}
                  onDone={() => {
                    setFinishBurst(null)
                    setHoldWinScreen(false)
                  }}
                />
              ) : null}
              {game.phase === 'won' &&
              winnerColor &&
              !finishBurst &&
              !holdWinScreen ? (
                <WinScreen
                  standings={standings}
                  onNewGame={newGame}
                />
              ) : null}
            </div>
          </div>
        </div>
      )}

      {rulesOpen ? (
        <RulesInfo variantId={rules.id} onClose={() => setRulesOpen(false)} />
      ) : null}

      {settingsOpen ? (
        <SettingsBox
          settings={settings}
          onChange={setSettings}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}

      {aboutOpen ? (
        <AboutBox onClose={() => setAboutOpen(false)} />
      ) : null}

      {settings.debugMode ? <ClusterStateDebugMenu /> : null}

      {debugDiceOpen ? (
        <DebugDicePicker
          onConfirm={handleDebugRollConfirm}
          onCancel={() => setDebugDiceOpen(false)}
        />
      ) : null}

      {quitConfirmOpen ? (
        <DialogWindow
          title="Quit to setup?"
          titleId="quit-confirm-title"
          onClose={() => setQuitConfirmOpen(false)}
          closeLabel="Cancel quit"
        >
          <p className="confirm-message">
            The current game will be lost if you continue.
          </p>
          <div className="confirm-actions">
            <button
              type="button"
              className="settings-btn"
              onClick={() => setQuitConfirmOpen(false)}
            >
              Cancel
            </button>
            <button type="button" className="play-btn" onClick={newGame}>
              Quit
            </button>
          </div>
        </DialogWindow>
      ) : null}
    </div>
  )
}

export default App
