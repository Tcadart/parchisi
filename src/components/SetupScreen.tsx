type Props = {
  playerCount: 2 | 3 | 4
  onPlayerCountChange: (n: 2 | 3 | 4) => void
  onStart: () => void
}

export default function SetupScreen({
  playerCount,
  onPlayerCountChange,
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
      <button type="button" className="play-btn" onClick={onStart}>
        Start game
      </button>
    </div>
  )
}
