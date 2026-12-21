import { useState } from 'react'
import type { PlayerColor } from '../game/constants'
import { eventText, sampleTurn, type MatchStats } from '../game/matchStats'
import DialogWindow from './DialogWindow'
import MatchAwards from './MatchAwards'
import MatchProgressChart, { EventGlyph } from './MatchProgressChart'

type Props = {
  matchStats: MatchStats
  /** Color per playerIndex. */
  colors: PlayerColor[]
  /** Display name per playerIndex. */
  names: string[]
  /** Match over: awards are final ("Awards") rather than live ("So far"). */
  finished: boolean
  onClose: () => void
}

/**
 * Match history dialog: progress chart, awards and key moments. Opened from
 * the menu during play and from the win screen.
 */
export default function HistoryPanel({
  matchStats,
  colors,
  names,
  finished,
  onClose,
}: Props) {
  const [selected, setSelected] = useState<number | null>(null)
  const { events } = matchStats
  // Newest first: the latest moments matter most mid-game.
  const moments = events.map((e, index) => ({ e, index })).reverse()

  return (
    <DialogWindow
      title="Match history"
      titleId="history-title"
      className="history-dialog"
      onClose={onClose}
      closeLabel="Close match history"
    >
      <div className="stats-body history-body">
        <section className="history-section" aria-labelledby="history-progress">
          <h3 id="history-progress" className="stats-overview-title">
            Progress toward victory
          </h3>
          <MatchProgressChart
            stats={matchStats}
            colors={colors}
            names={names}
            selected={selected}
            onSelect={setSelected}
          />
        </section>

        <section className="history-section" aria-labelledby="history-awards">
          <h3 id="history-awards" className="stats-overview-title">
            {finished ? 'Awards' : 'Awards so far'}
          </h3>
          <MatchAwards stats={matchStats} colors={colors} names={names} />
        </section>

        <section className="history-section" aria-labelledby="history-moments">
          <h3 id="history-moments" className="stats-overview-title">
            Key moments
          </h3>
          {moments.length === 0 ? (
            <p className="history-empty">Nothing notable yet.</p>
          ) : (
            <ol className="history-moments">
              {moments.map(({ e, index }) => (
                <li key={index}>
                  <button
                    type="button"
                    className={`history-moment${index === selected ? ' is-selected' : ''}`}
                    aria-pressed={index === selected}
                    onClick={() => setSelected(index === selected ? null : index)}
                  >
                    <span className="history-moment-turn">
                      Turn {sampleTurn(matchStats, e.sample)}
                    </span>
                    <EventGlyph kind={e.kind} color={colors[e.player] ?? 'neutral'} />
                    <span className="history-moment-text">{eventText(e, names)}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </DialogWindow>
  )
}
