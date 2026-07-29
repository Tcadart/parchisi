type Props = {
  playerCount: 2 | 3 | 4
  onPlayerCountChange: (n: 2 | 3 | 4) => void
  /** When true, others keep playing after 1st place until one remains. */
  playUntilOneLeft: boolean
  onPlayUntilOneLeftChange: (value: boolean) => void
  onStart: () => void
}

export default function SetupScreen({
  playerCount,
  onPlayerCountChange,
  playUntilOneLeft,
  onPlayUntilOneLeftChange,
  onStart,
}: Props) {
  return (
    <div className="setup-screen">
      <p className="setup-lead">Hot-seat Parcheesi — Regular rules</p>
      <fieldset className="setup-players">
        <legend>Players</legend>
        <div className="setup-player-choices">
          {([2, 3, 4] as const).map((n) => (
            <button
              key={n}
              type="button"
              className={
                playerCount === n
                  ? 'setup-count-btn setup-count-btn--active'
                  : 'setup-count-btn'
              }
              onClick={() => onPlayerCountChange(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="setup-option">
        <input
          type="checkbox"
          checked={playUntilOneLeft}
          onChange={(e) => onPlayUntilOneLeftChange(e.target.checked)}
        />
        <span>
          Allow others to finish after 1st place
          <span className="setup-option-hint">
            {playUntilOneLeft
              ? 'Game ends when one player is left'
              : 'Game ends when the first player finishes'}
          </span>
        </span>
      </label>
      <button type="button" className="play-btn" onClick={onStart}>
        Start game
      </button>
    </div>
  )
}
