import type { PlayerColor } from '../game/constants'

type Props = {
  winnerColor: PlayerColor
  onNewGame: () => void
}

export default function WinScreen({ winnerColor, onNewGame }: Props) {
  return (
    <div className="win-screen" role="dialog" aria-label="Game over">
      <p className="win-message">
        <span className={`win-swatch win-swatch--${winnerColor}`} />
        {winnerColor} wins
      </p>
      <button type="button" className="play-btn" onClick={onNewGame}>
        New game
      </button>
    </div>
  )
}
