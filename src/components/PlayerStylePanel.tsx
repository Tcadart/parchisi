import { useEffect, useRef, type CSSProperties, type RefObject } from 'react'
import {
  COLOR_SWATCHES,
  PLAYER_NAME_MAX,
  DICE_STYLE_IDS,
  DICE_STYLE_LABELS,
  PIECE_ICONS,
  PIECE_ICON_LABELS,
  colorNameFromHex,
  diceColors,
  isColorTooClose,
  normalizePlayerName,
  type PlayerStyle,
} from '../game/playerStyles'
import PieceIconShape from './PieceIconShape'

type Props = {
  playerNumber: number
  style: PlayerStyle
  /** Theme color for this player (what "Reset" goes back to). */
  themeColor: string
  /**
   * Effective colors of the other seated players: swatches the same as or
   * too close to one of them are disabled.
   */
  otherColors: readonly string[]
  onChange: (next: PlayerStyle) => void
  onClose: () => void
  /** The button that toggles this panel (its clicks are not "outside"). */
  anchorRef?: RefObject<HTMLElement | null>
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/**
 * Non-modal per-player cosmetics panel, anchored to that player's desk.
 * Several can be open at once; the game keeps running underneath.
 */
export default function PlayerStylePanel({
  playerNumber,
  style,
  themeColor,
  otherColors,
  onChange,
  onClose,
  anchorRef,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  // Click / tap outside or Escape closes the panel and drops its focus.
  useEffect(() => {
    const close = () => {
      const active = document.activeElement
      if (active instanceof HTMLElement && panelRef.current?.contains(active)) {
        active.blur()
      }
      onCloseRef.current()
    }
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null
      if (!target) return
      if (panelRef.current?.contains(target)) return
      if (anchorRef?.current?.contains(target)) return
      close()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [anchorRef])

  const hex = style.color ?? themeColor
  const update = (patch: Partial<PlayerStyle>) => onChange({ ...style, ...patch })
  const takenBy = (c: string) => isColorTooClose(c, otherColors)
  // Override ignored on the board (another player's color is too close).
  const overrideBlocked = style.color !== null && takenBy(style.color)

  return (
    <div
      ref={panelRef}
      className="player-style-pop"
      role="group"
      aria-label={`Player ${playerNumber} look`}
    >
      <div className="player-style-pop-head">
        <input
          type="text"
          className="player-style-name-input"
          aria-label={`Player ${playerNumber} name`}
          placeholder={`Player ${playerNumber}`}
          maxLength={PLAYER_NAME_MAX}
          value={style.name ?? ''}
          // Keep raw text while typing (spaces between words); trim on blur.
          onChange={(e) =>
            update({ name: e.target.value === '' ? null : e.target.value })
          }
          onBlur={() => {
            const name = normalizePlayerName(style.name)
            if (name !== style.name) update({ name })
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
        <button
          type="button"
          className="player-style-pop-close"
          aria-label={`Close Player ${playerNumber} look`}
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div
        className="player-style-options"
        role="radiogroup"
        aria-label="Color"
      >
        <button
          type="button"
          role="radio"
          aria-checked={style.color === null}
          className="player-style-swatch-btn player-style-swatch-btn--reset"
          style={{ background: themeColor }}
          title="Theme color"
          aria-label="Theme color"
          disabled={style.color !== null && takenBy(themeColor)}
          onClick={() => update({ color: null })}
        >
          ↺
        </button>
        {COLOR_SWATCHES.map((c) => {
          const taken = takenBy(c)
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={style.color !== null && same(hex, c)}
              className="player-style-swatch-btn"
              style={{ background: c }}
              title={
                taken
                  ? `${colorNameFromHex(c)} (too close to another player)`
                  : colorNameFromHex(c)
              }
              aria-label={colorNameFromHex(c)}
              disabled={taken}
              onClick={() => update({ color: c })}
            />
          )
        })}
      </div>
      {overrideBlocked ? (
        <p className="player-style-warn">
          Too close to another player's color: the theme color is used instead.
        </p>
      ) : null}

      <div
        className="player-style-options"
        role="radiogroup"
        aria-label="Piece icon"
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
            onClick={() => update({ icon })}
          >
            <svg viewBox="-1.2 -1.2 2.4 2.4" aria-hidden>
              <circle
                r={1}
                fill={hex}
                stroke="rgb(0 0 0 / 45%)"
                strokeWidth={0.16}
              />
              {icon === 'none' ? (
                // Plain pieces: a "no icon" slash so it doesn't look broken.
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

      <div className="player-style-options" role="radiogroup" aria-label="Dice">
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
              onClick={() => update({ dice: id })}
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
  )
}
