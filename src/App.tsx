import { useEffect, useRef, useState } from 'react'
import Board from './components/Board'
import DebugDicePicker from './components/DebugDicePicker'
import FinishFireworks from './components/FinishFireworks'
import FullscreenToggle from './components/FullscreenToggle'
import PlayerDice from './components/PlayerDice'
import RulesInfo from './components/RulesInfo'
import SettingsBox from './components/SettingsBox'
import SetupScreen from './components/SetupScreen'
import WinScreen from './components/WinScreen'
import {
  DEFAULT_BOARD_SETTINGS,
  type BoardSettings,
} from './game/boardSettings'
import type { PlayerColor } from './game/constants'
import {
  seatColorsForCombo,
  type HomeSeat,
} from './game/homeSeats'
import { seatsForPlayerCount } from './game/pieceLayout'
import { isDoubles } from './game/dice'
import {
  CAPTURE_BONUS,
  FINISH_BONUS,
  forcedSumNestExitMove,
  getRules,
  MAX_CONSECUTIVE_DOUBLES,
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

function solePlayablePiece(state: GameState): number | null {
  const moves = rules.listLegalMoves(state)
  const indexes = new Set(moves.map((m) => m.pieceIndex))
  if (indexes.size !== 1) return null
  return indexes.values().next().value ?? null
}

function App() {
  const [settings, setSettings] = useState<BoardSettings>(
    () => getBootSession()?.settings ?? DEFAULT_BOARD_SETTINGS,
  )
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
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
      return g?.phase === 'moving' ? solePlayablePiece(g) : null
    },
  )
  const [isRollingAnim, setIsRollingAnim] = useState(false)
  const [isPieceAnim, setIsPieceAnim] = useState(false)
  const [playableFlashId, setPlayableFlashId] = useState(0)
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
  const rollTimerRef = useRef<number | null>(null)
  const pendingFinishRef = useRef<{
    color: PlayerColor
    shotCount: 1 | 3
  } | null>(null)
  const finishBurstIdRef = useRef(0)
  /** Bumped when a roll is taken (or game reset); your-turn plays once per id. */
  const rollOpportunityRef = useRef(0)
  const playedRollOpportunityRef = useRef<number | null>(null)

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

  const seatColors = seatColorsForCombo(settings.homeColorCombo)
  const inputLocked =
    isRollingAnim || isPieceAnim || rollHandoffLock || debugDiceOpen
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
  const playableForUi = showPlayable ? playablePieceIndexes : new Set<number>()
  const dieValuesForUi = showPlayable
    ? playableDieValues
    : new Map<number, number[]>()
  const selectedForUi = showPlayable ? selectedPieceIndex : null
  const pickerForUi = showPlayable ? pickerMoves : []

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

  /** Apply one move; highlight sole playable piece if another die remains. */
  function applyPlayerMove(state: GameState, move: LegalMove) {
    const next = rules.applyMove(state, move)
    setGame(next)
    setSelectedPieceIndex(
      next.phase === 'moving' ? solePlayablePiece(next) : null,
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
    }
  }

  /** Sum-to-5 nest exit is forced and auto-played (no piece click). */
  function applyForcedSumNestExit(state: GameState): boolean {
    const forced = forcedSumNestExitMove(state)
    if (!forced) return false
    applyPlayerMove(state, forced)
    return true
  }

  // After roll (or session restore): auto-enter on a composed 5.
  useEffect(() => {
    if (!game || game.phase !== 'moving' || isRollingAnim || isPieceAnim) return
    applyForcedSumNestExit(game)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run when game/anim flags change
  }, [game, isRollingAnim, isPieceAnim])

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

  function startGame() {
    clearRollTimer()
    const seats = seatsForPlayerCount(playerCount)
    setSelectedPieceIndex(null)
    setIsRollingAnim(false)
    setIsPieceAnim(false)
    setRollingPlayerIndex(null)
    setPlayerLastRolls(seats.map(() => null))
    pendingFinishRef.current = null
    setFinishBurst(null)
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
    setIsRollingAnim(false)
    setIsPieceAnim(false)
    setRollingPlayerIndex(null)
    setPlayerLastRolls([])
    pendingFinishRef.current = null
    setFinishBurst(null)
    rollOpportunityRef.current += 1
    playedRollOpportunityRef.current = null
    setGame(null)
  }

  function applyRoll(roll?: [number, number]) {
    if (!game || game.phase !== 'rolling') return
    if (isRollingAnim || isPieceAnim || rollHandoffLock) return

    const next = rules.rollDice(game, roll)
    const playerIndex = game.currentPlayer
    const canPlay = next.phase === 'moving'
    const tripleDoubles =
      next.lastRoll !== null &&
      isDoubles(next.lastRoll) &&
      game.consecutiveDoubles + 1 >= MAX_CONSECUTIVE_DOUBLES
    rollOpportunityRef.current += 1
    playSound('rollingDice')
    if (tripleDoubles) playSound('hoHoHo')
    setSelectedPieceIndex(null)
    setRollingPlayerIndex(playerIndex)
    setIsRollingAnim(true)
    // Defer turn advance when the roll is unplayable so faces stay readable.
    if (canPlay) setGame(next)
    setPlayerLastRolls((prev) => {
      const copy = [...prev]
      copy[playerIndex] = next.lastRoll
      return copy
    })
    clearRollTimer()
    rollTimerRef.current = window.setTimeout(() => {
      setIsRollingAnim(false)
      if (canPlay) {
        rollTimerRef.current = null
        setRollingPlayerIndex(null)
        if (!forcedSumNestExitMove(next)) {
          setSelectedPieceIndex(solePlayablePiece(next))
          setPlayableFlashId((n) => n + 1)
        }
        return
      }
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

  function handlePieceClick(pieceIndex: number) {
    if (!game || game.phase !== 'moving' || inputLocked) return
    if (!playablePieceIndexes.has(pieceIndex)) return
    playSound('buttonClick')
    const unique = uniqueMovesForPiece(game, pieceIndex)
    if (unique.length === 1) {
      handlePickMove(unique[0]!)
      return
    }
    setSelectedPieceIndex(pieceIndex)
  }

  function handlePickMove(move: LegalMove, fromDiePicker = false) {
    if (!game || inputLocked) return
    if (fromDiePicker) playSound('buttonClick')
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
        isRolling={isThisRolling}
        allowRoll={!inputLocked}
        onRoll={handleRoll}
      />
    )
  }

  const playing = game !== null

  return (
    <div className={playing ? 'app app--playing' : 'app'}>
      <div className="app-toolbar">
        <button
          type="button"
          className="settings-cog-btn"
          onClick={() => setRulesOpen(true)}
          aria-label="Game rules"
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
              d="M11 7h2v2h-2V7Zm0 4h2v6h-2v-6Zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8Z"
            />
          </svg>
        </button>
        <button
          type="button"
          className="settings-cog-btn"
          onClick={() => setSettingsOpen(true)}
          aria-label="Board settings"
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
              d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.07 7.07 0 0 0-1.63-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94L2.83 14.52a.5.5 0 0 0-.12.64l1.92 3.32c.14.24.43.34.68.24l2.39-.96c.5.39 1.04.71 1.63.94l.36 2.54c.05.24.26.42.5.42h3.84c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.55 1.63-.94l2.39.96c.25.1.54 0 .68-.24l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2Z"
            />
          </svg>
        </button>
        {playing ? (
          <button
            type="button"
            className="settings-cog-btn"
            onClick={() => setQuitConfirmOpen(true)}
            aria-label="Quit to setup"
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
                d="M10.09 15.59 11.5 17l5-5-5-5-1.41 1.41L12.67 11H3v2h9.67l-2.58 2.59ZM19 3H5a2 2 0 0 0-2 2v4h2V5h14v14H5v-4H3v4a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2Z"
              />
            </svg>
          </button>
        ) : null}
        <FullscreenToggle />
      </div>

      <h1>Parcheesi</h1>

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
                onPickMove={(move) => handlePickMove(move, true)}
                onClearSelection={() => setSelectedPieceIndex(null)}
                onPieceAnimChange={handlePieceAnimChange}
                onCaptureBurst={() => playSound('capture')}
              />
              <div className="board-dice" aria-label="Player dice">
                {CORNER_SEATS.map((seat) => renderSeatDice(seat))}
              </div>
              {finishBurst ? (
                <FinishFireworks
                  key={finishBurst.id}
                  color={finishBurst.color}
                  shotCount={finishBurst.shotCount}
                  onDone={() => setFinishBurst(null)}
                />
              ) : null}
              {game.phase === 'won' && winnerColor && !finishBurst ? (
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

      {debugDiceOpen ? (
        <DebugDicePicker
          onConfirm={handleDebugRollConfirm}
          onCancel={() => setDebugDiceOpen(false)}
        />
      ) : null}

      {quitConfirmOpen ? (
        <div
          className="settings-overlay"
          role="presentation"
          onClick={() => setQuitConfirmOpen(false)}
        >
          <div
            className="settings-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quit-confirm-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="quit-confirm-title" className="settings-dialog-title">
              Quit to setup?
            </h2>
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
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default App
