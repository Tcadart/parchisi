import type { CSSProperties } from 'react'
import type { PlayerColor } from '../game/constants'
import {
  DICE_STYLE_IDS,
  DICE_STYLE_LABELS,
  PIECE_ICONS,
  PIECE_ICON_LABELS,
  diceColors,
  playerColorName,
  type PlayerStyle,
  type PlayerStyles,
} from '../game/playerStyles'
import type { BoardPalette } from '../game/themes'
import DialogWindow from './DialogWindow'
import PieceIconShape from './PieceIconShape'

type Player = { color: PlayerColor; playerNumber: number }

type Props = {
  /** Players in this match, in turn order. */
  players: Player[]
  styles: PlayerStyles
  /** Theme palette before player overrides (the "reset" colors). */
  themePalette: BoardPalette
  onChange: (next: PlayerStyles) => void
  onClose: () => void
}

export default function PlayerStylesBox({
  players,
  styles,
  themePalette,
  onChange,
  onClose,
}: Props) {
  const hexFor = (c: PlayerColor) => styles[c].color ?? themePalette[c]

  const update = (c: PlayerColor, patch: Partial<PlayerStyle>) =>
    onChange({ ...styles, [c]: { ...styles[c], ...patch } })

  return (
    <DialogWindow
      title="Players"
      titleId="player-styles-title"
      onClose={onClose}
      closeLabel="Close player settings"
    >
      <div className="settings-body player-styles">
        {players.map(({ color, playerNumber }) => {
          const style = styles[color]
          const hex = hexFor(color)
          const clash = players.find(
            (p) =>
              p.color !== color &&
              hexFor(p.color).toLowerCase() === hex.toLowerCase(),
          )
          return (
            <fieldset key={color} className="settings-box player-style-card">
              <legend className="player-style-legend">
                <span
                  className="player-style-swatch"
                  style={{ background: hex }}
                  aria-hidden
                />
                Player {playerNumber}
                <span className="player-style-name">
                  {playerColorName(color, styles)}
                </span>
              </legend>

              <div className="settings-item">
                <div className="settings-row">
                  <label
                    className="settings-label"
                    htmlFor={`player-color-${color}`}
                  >
                    Color
                  </label>
                  <div className="settings-controls">
                    <input
                      id={`player-color-${color}`}
                      type="color"
                      className="player-style-color"
                      value={hex.toLowerCase()}
                      onChange={(e) => update(color, { color: e.target.value })}
                    />
                    <button
                      type="button"
                      className="settings-btn"
                      disabled={style.color === null}
                      onClick={() => update(color, { color: null })}
                    >
                      Reset
                    </button>
                  </div>
                </div>
                {clash ? (
                  <p className="settings-hint player-style-warn">
                    Same color as Player {clash.playerNumber}: pieces will be
                    hard to tell apart.
                  </p>
                ) : null}
              </div>

              <div className="settings-item">
                <span className="settings-label">Piece icon</span>
                <div
                  className="player-style-options"
                  role="radiogroup"
                  aria-label={`Player ${playerNumber} piece icon`}
                >
                  {PIECE_ICONS.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      role="radio"
                      aria-checked={style.icon === icon}
                      title={PIECE_ICON_LABELS[icon]}
                      aria-label={PIECE_ICON_LABELS[icon]}
                      className="player-style-option"
                      onClick={() => update(color, { icon })}
                    >
                      <svg viewBox="-1.2 -1.2 2.4 2.4" aria-hidden>
                        <circle
                          r={1}
                          fill={hex}
                          stroke="rgb(0 0 0 / 45%)"
                          strokeWidth={0.16}
                        />
                        {icon === 'none' ? (
                          // Plain pieces: show a "no icon" slash so it doesn't look broken.
                          <line
                            x1={-0.55}
                            y1={0.55}
                            x2={0.55}
                            y2={-0.55}
                            stroke="#FFFFFF"
                            strokeWidth={0.16}
                            strokeLinecap="round"
                            opacity={0.85}
                          />
                        ) : (
                          <PieceIconShape icon={icon} r={1} />
                        )}
                      </svg>
                    </button>
                  ))}
                </div>
              </div>

              <div className="settings-item">
                <span className="settings-label">Dice</span>
                <div
                  className="player-style-options"
                  role="radiogroup"
                  aria-label={`Player ${playerNumber} dice`}
                >
                  {DICE_STYLE_IDS.map((id) => {
                    const dc = diceColors(id, hex)
                    return (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={style.dice === id}
                        title={DICE_STYLE_LABELS[id]}
                        aria-label={DICE_STYLE_LABELS[id]}
                        className="player-style-option"
                        onClick={() => update(color, { dice: id })}
                      >
                        <span
                          className="player-style-die"
                          style={
                            {
                              '--die-face-from': dc.from,
                              '--die-face-to': dc.to,
                              '--die-pip': dc.pip,
                            } as CSSProperties
                          }
                          aria-hidden
                        >
                          <span />
                          <span />
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </fieldset>
          )
        })}
      </div>

      <button
        type="button"
        className="play-btn settings-done-btn"
        onClick={onClose}
      >
        Done
      </button>
    </DialogWindow>
  )
}
