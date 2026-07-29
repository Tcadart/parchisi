import { useEffect, useRef, useState } from 'react'
import Board from './components/Board'
import PlayerDice from './components/PlayerDice'
import SettingsBox from './components/SettingsBox'
import SetupScreen from './components/SetupScreen'
import WinScreen from './components/WinScreen'
import {
  DEFAULT_BOARD_SETTINGS,
  type BoardSettings,
} from './game/boardSettings'
import {
  seatColorsForCombo,
  type HomeSeat,
} from './game/homeSeats'
import { seatsForPlayerCount } from './game/pieceLayout'
import { getRules } from './game/rules'
import {
  loadSession,
  saveSession,
  SESSION_VERSION,
  type PersistedSession,
} from './game/sessionPersist'
import type { GameState, LegalMove } from './game/types'

const rules = getRules('regular')
const ROLL_ANIM_MS = 300
/** Pause between chained auto-moves (one die at a time). */
const BETWEEN_AUTO_MOVES_MS = 180

const CORNER_SEATS: HomeSeat[] = ['nw', 'ne', 'sw', 'se']

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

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

/** Collapse moves that differ only by dieIndex (e.g. doubles). */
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

function soleUniqueMove(state: GameState): LegalMove | null {
  const moves = uniqueMoves(rules.listLegalMoves(state))
  if (moves.length !== 1) return null
  return moves[0] ?? null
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
  const [quitConfirmOpen, setQuitConfirmOpen] = useState(false)
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(
    () => getBootSession()?.playerCount ?? 4,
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
  const [isAutoMoving, setIsAutoMoving] = useState(false)
  const [rollingPlayerIndex, setRollingPlayerIndex] = useState<number | null>(
    null,
  )
  const rollTimerRef = useRef<number | null>(null)
  const autoMoveGenRef = useRef(0)
  const pieceAnimRef = useRef({
    animating: false,
    waiters: [] as Array<() => void>,
  })

  useEffect(() => {
    return () => {
      if (rollTimerRef.current !== null) {
        window.clearTimeout(rollTimerRef.current)
      }
      autoMoveGenRef.current += 1
    }
  }, [])

  useEffect(() => {
    saveSession({
      version: SESSION_VERSION,
      settings,
      playerCount,
      game,
      playerLastRolls,
    })
  }, [settings, playerCount, game, playerLastRolls])

  const seatColors = seatColorsForCombo(settings.homeColorCombo)
  const legal = game ? rules.listLegalMoves(game) : []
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
    selectedPieceIndex === null
      ? []
      : legal.filter((m) => m.pieceIndex === selectedPieceIndex)

  const inputLocked = isRollingAnim || isPieceAnim || isAutoMoving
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

  function clearRollTimer() {
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current)
      rollTimerRef.current = null
    }
  }

  function cancelAutoMoves() {
    autoMoveGenRef.current += 1
    setIsAutoMoving(false)
  }

  function handlePieceAnimChange(animating: boolean) {
    setIsPieceAnim(animating)
    pieceAnimRef.current.animating = animating
    if (!animating) {
      const waiters = pieceAnimRef.current.waiters
      pieceAnimRef.current.waiters = []
      for (const w of waiters) w()
    }
  }

  /** Wait for Board motion after a `setGame` that moved pieces. */
  async function waitForMoveAnimation(): Promise<void> {
    const started = performance.now()
    while (
      !pieceAnimRef.current.animating &&
      performance.now() - started < 120
    ) {
      await new Promise<void>((r) => requestAnimationFrame(() => r()))
    }
    if (!pieceAnimRef.current.animating) return
    await new Promise<void>((resolve) => {
      pieceAnimRef.current.waiters.push(resolve)
    })
  }

  /**
   * Apply `firstMove` (if any), then any further sole legal moves one die at a
   * time: animate each, pause, then the next.
   */
  async function continueNoChoice(
    state: GameState,
    firstMove?: LegalMove,
  ): Promise<void> {
    const gen = ++autoMoveGenRef.current
    let current = state
    let move = firstMove ?? soleUniqueMove(current)

    if (!move) {
      setSelectedPieceIndex(solePlayablePiece(current))
      return
    }

    setIsAutoMoving(true)
    setSelectedPieceIndex(null)

    let pauseBefore = false
    while (move && current.phase === 'moving') {
      if (gen !== autoMoveGenRef.current) return

      if (pauseBefore) {
        await sleep(BETWEEN_AUTO_MOVES_MS)
        if (gen !== autoMoveGenRef.current) return
      }

      current = rules.applyMove(current, move)
      setGame(current)
      await waitForMoveAnimation()
      if (gen !== autoMoveGenRef.current) return

      pauseBefore = true
      move = current.phase === 'moving' ? soleUniqueMove(current) : null
    }

    if (gen !== autoMoveGenRef.current) return
    setSelectedPieceIndex(
      current.phase === 'moving' ? solePlayablePiece(current) : null,
    )
    setIsAutoMoving(false)
  }

  function startGame() {
    clearRollTimer()
    cancelAutoMoves()
    const seats = seatsForPlayerCount(playerCount)
    setSelectedPieceIndex(null)
    setIsRollingAnim(false)
    setIsPieceAnim(false)
    setRollingPlayerIndex(null)
    setPlayerLastRolls(seats.map(() => null))
    setGame(rules.createInitialState(seats))
  }

  function newGame() {
    clearRollTimer()
    cancelAutoMoves()
    setQuitConfirmOpen(false)
    setSelectedPieceIndex(null)
    setIsRollingAnim(false)
    setIsPieceAnim(false)
    setRollingPlayerIndex(null)
    setPlayerLastRolls([])
    setGame(null)
  }

  function handleRoll() {
    if (!game || game.phase !== 'rolling' || inputLocked) return
    const playerIndex = game.currentPlayer
    setSelectedPieceIndex(null)
    setRollingPlayerIndex(playerIndex)
    setIsRollingAnim(true)
    const next = rules.rollDice(game)
    setGame(next)
    setPlayerLastRolls((prev) => {
      const copy = [...prev]
      copy[playerIndex] = next.lastRoll
      return copy
    })
    clearRollTimer()
    rollTimerRef.current = window.setTimeout(() => {
      rollTimerRef.current = null
      setIsRollingAnim(false)
      setRollingPlayerIndex(null)
      if (next.phase === 'moving') {
        void continueNoChoice(next)
      }
    }, ROLL_ANIM_MS)
  }

  function handlePieceClick(pieceIndex: number) {
    if (!game || game.phase !== 'moving' || inputLocked) return
    if (!playablePieceIndexes.has(pieceIndex)) return
    const unique = uniqueMovesForPiece(game, pieceIndex)
    if (unique.length === 1) {
      handlePickMove(unique[0]!)
      return
    }
    setSelectedPieceIndex(pieceIndex)
  }

  function handlePickMove(move: LegalMove) {
    if (!game || inputLocked) return
    void continueNoChoice(game, move)
  }

  function displayRoll(playerIndex: number): [number, number] | null {
    if (!game) return null
    return playerLastRolls[playerIndex] ?? null
  }

  function renderSeatDice(seat: HomeSeat) {
    if (!game || game.phase === 'won') return null
    const playerIndex = game.seats.indexOf(seat)
    if (playerIndex === -1) return null

    const isActive = playerIndex === game.currentPlayer
    const color = seatColors[seat]
    const lastRoll = displayRoll(playerIndex)
    const isThisRolling =
      isRollingAnim && rollingPlayerIndex === playerIndex
    // Grey out a prior turn's faces until this seat is mid-tumble or moving.
    const dimPrevious =
      lastRoll !== null &&
      !isThisRolling &&
      !(isActive && game.phase === 'moving')

    return (
      <PlayerDice
        key={seat}
        seat={seat}
        color={color}
        playerNumber={playerIndex + 1}
        isActive={isActive}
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
      </div>

      <h1>Parcheesi</h1>

      {game === null ? (
        <SetupScreen
          playerCount={playerCount}
          onPlayerCountChange={setPlayerCount}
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
                game={game}
                playablePieceIndexes={playableForUi}
                playableDieValues={dieValuesForUi}
                selectedPieceIndex={selectedForUi}
                pickerMoves={pickerForUi}
                onPieceClick={handlePieceClick}
                onPickMove={handlePickMove}
                onClearSelection={() => setSelectedPieceIndex(null)}
                onPieceAnimChange={handlePieceAnimChange}
              />
              <div className="board-dice" aria-label="Player dice">
                {CORNER_SEATS.map((seat) => renderSeatDice(seat))}
              </div>
              {game.phase === 'won' && winnerColor ? (
                <WinScreen
                  winnerColor={winnerColor}
                  onNewGame={newGame}
                />
              ) : null}
            </div>
          </div>
        </div>
      )}

      {settingsOpen ? (
        <SettingsBox
          settings={settings}
          onChange={setSettings}
          onClose={() => setSettingsOpen(false)}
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
