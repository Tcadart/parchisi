import type { PlayerColor } from '../game/constants'

type Props = {
  /** Finish order (1st … last). */
  standings: PlayerColor[]
  /** Display name per color (follows custom player colors). */
  colorNames?: Partial<Record<PlayerColor, string>>
  /** Opens the match history dialog (chart, awards, key moments). */
  onShowHistory?: () => void
  onNewGame: () => void
}

function defaultName(color: PlayerColor): string {
  return color.charAt(0).toUpperCase() + color.slice(1)
}

export default function WinScreen({
  standings,
  colorNames,
  onShowHistory,
  onNewGame,
}: Props) {
  const winner = standings[0]
  const nameOf = (c: PlayerColor) => colorNames?.[c] ?? defaultName(c)
  return (
    <div className="win-screen" role="dialog" aria-label="Game over">
      {winner ? (
        <p className="win-message">
          <span className={`win-swatch win-swatch--${winner}`} />
          {nameOf(winner)} wins
        </p>
      ) : null}
      {standings.length > 1 ? (
        <ol className="win-standings">
          {standings.map((color, i) => (
            <li key={`${color}-${i}`}>
              <span className={`win-swatch win-swatch--${color}`} />
              {i + 1}. {nameOf(color)}
            </li>
          ))}
        </ol>
      ) : null}
      <div className="win-actions">
        {onShowHistory ? (
          <button
            type="button"
            className="settings-btn win-history-btn"
            onClick={onShowHistory}
          >
            Match history
          </button>
        ) : null}
        <button type="button" className="play-btn" onClick={onNewGame}>
          New game
        </button>
      </div>
    </div>
  )
}
