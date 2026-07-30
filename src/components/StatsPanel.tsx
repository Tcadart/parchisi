import { useId, useState } from 'react'
import { TRACK_LENGTH, type PlayerColor } from '../game/constants'
import type { HomeSeat } from '../game/homeSeats'
import {
  FAIRNESS_CHI2_SKEW,
  FAIRNESS_MIN_ROLLS,
  fairnessSummary,
  finishedCount,
  PIECE_PROGRESS_MAX,
  PLAYER_PROGRESS_MAX,
  playerProgressPercent,
  type MatchStats,
} from '../game/matchStats'
import type { GameState } from '../game/types'
import DialogWindow from './DialogWindow'

type Props = {
  game: GameState
  matchStats: MatchStats
  seatColors: Record<HomeSeat, PlayerColor>
  onClose: () => void
}

function fairnessLabelText(
  label: ReturnType<typeof fairnessSummary>['label'],
): string {
  switch (label) {
    case 'tooFew':
      return 'Too few rolls'
    case 'balanced':
      return 'Balanced'
    case 'skewed':
      return 'Skewed'
  }
}

function InfoPopover({
  title,
  children,
}: {
  title: string
  children: string
}) {
  const [open, setOpen] = useState(false)
  const popoverId = useId()

  return (
    <span className="stats-info">
      <button
        type="button"
        className="stats-info-btn"
        aria-label={title}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        i
      </button>
      {open ? (
        <span id={popoverId} className="stats-info-popover" role="note">
          {children}
        </span>
      ) : null}
    </span>
  )
}

export default function StatsPanel({
  game,
  matchStats,
  seatColors,
  onClose,
}: Props) {
  return (
    <DialogWindow
      title="Match stats"
      titleId="stats-title"
      className="stats-dialog"
      onClose={onClose}
      closeLabel="Close stats"
    >
      <div className="stats-body">
        <p className="stats-hint">Current match only. Resets on New game / Leave.</p>

        <div className="stats-players">
          {game.seats.map((seat, playerIndex) => {
            const color = seatColors[seat]
            const player = matchStats.players[playerIndex]
            if (!player) return null
            const progress = playerProgressPercent(
              game.seats,
              game.pieces,
              playerIndex,
            )
            const finished = finishedCount(game.pieces, playerIndex)
            const fair = fairnessSummary(player)
            const maxFace = Math.max(1, ...player.faceCounts)

            return (
              <section
                key={seat}
                className="stats-player"
                aria-label={`Player ${playerIndex + 1} ${color}`}
              >
                <header className="stats-player-header">
                  <span className={`win-swatch win-swatch--${color}`} />
                  <span className="stats-player-name">
                    Player {playerIndex + 1}
                  </span>
                </header>

                <dl className="stats-metrics">
                  <div className="stats-metric">
                    <dt>Eaten</dt>
                    <dd>{player.eaten}</dd>
                  </div>
                  <div className="stats-metric">
                    <dt>Finished</dt>
                    <dd>{finished}</dd>
                  </div>
                  <div className="stats-metric">
                    <dt>Nest returns</dt>
                    <dd>{player.nestReturns}</dd>
                  </div>
                  <div className="stats-metric stats-metric--progress">
                    <dt>
                      Progress
                      <InfoPopover title="How progress is calculated">
                        {`Each piece scores 0-${PIECE_PROGRESS_MAX}: nest 0, track steps from your start (0 at start), home corridor ${TRACK_LENGTH}+index, finished ${PIECE_PROGRESS_MAX}. Player total / ${PLAYER_PROGRESS_MAX}, shown as %.`}
                      </InfoPopover>
                    </dt>
                    <dd>
                      <span className="stats-progress-value">{progress}%</span>
                      <span
                        className="stats-progress-bar"
                        role="meter"
                        aria-valuenow={progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <span
                          className={`stats-progress-fill stats-progress-fill--${color}`}
                          style={{ width: `${progress}%` }}
                        />
                      </span>
                    </dd>
                  </div>
                </dl>

                <div className="stats-dice">
                  <div className="stats-dice-header">
                    <span>Dice</span>
                    <InfoPopover title="How dice fairness is calculated">
                      {`Each roll adds both faces to a 1-6 histogram. Fairness uses a chi-square test vs equal faces (skewed if chi-square > ${FAIRNESS_CHI2_SKEW} after ${FAIRNESS_MIN_ROLLS}+ rolls). Doubles expected rate is 1/6. Agnès Mode and debug rolls can bias the sample.`}
                    </InfoPopover>
                  </div>
                  <div className="stats-face-bars" aria-label="Face frequencies">
                    {player.faceCounts.map((count, i) => {
                      const face = i + 1
                      const heightPct = (100 * count) / maxFace
                      return (
                        <div key={face} className="stats-face">
                          <span
                            className="stats-face-bar"
                            style={{ height: `${heightPct}%` }}
                            title={`${face}: ${count}`}
                          />
                          <span className="stats-face-label">{face}</span>
                        </div>
                      )
                    })}
                  </div>
                  <p className="stats-dice-summary">
                    {fairnessLabelText(fair.label)}
                    {player.rolls > 0
                      ? ` · ${player.rolls} rolls · doubles ${Math.round((fair.doublesRate ?? 0) * 100)}% (exp. ${Math.round(fair.expectedDoublesRate * 100)}%)`
                      : ' · no rolls yet'}
                  </p>
                </div>
              </section>
            )
          })}
        </div>
      </div>

      <button type="button" className="play-btn settings-done-btn" onClick={onClose}>
        Done
      </button>
    </DialogWindow>
  )
}
