import type { PlayerColor } from '../game/constants'
import type { HomeSeat } from '../game/homeSeats'
import { isBonusValue } from '../game/rules'
import { DIE_PIP_LAYOUTS } from './diePips'

type Props = {
  seat: HomeSeat
  color: PlayerColor
  /** 1-based display name: Player 1, Player 2, … */
  playerNumber: number
  isActive: boolean
  /** Player completed all pieces — hide dice; avatar keeps the outer HUD corner. */
  finished?: boolean
  phase: 'rolling' | 'moving' | 'won'
  lastRoll: [number, number] | null
  remainingDice: number[]
  /** Apply spent-die styling (current player while moving). */
  showSpent: boolean
  /** Grey out a prior turn's roll (inactive seat). */
  dimPrevious: boolean
  consecutiveDoubles: number
  /** UI-only tumble after roll click. */
  isRolling: boolean
  /** False while any seat is mid-tumble (blocks next seat from rolling early). */
  allowRoll: boolean
  onRoll: () => void
}

function dieSpent(
  faceSlot: 0 | 1,
  lastRoll: [number, number],
  remaining: number[],
): boolean {
  // Ignore bonuses so +10/+20 do not mask a spent rolled face.
  const rem = remaining.filter((v) => !isBonusValue(v))
  for (let i = 0; i <= faceSlot; i++) {
    const v = lastRoll[i]
    const idx = rem.indexOf(v)
    if (idx === -1) {
      return i === faceSlot
    }
    if (i === faceSlot) return false
    rem.splice(idx, 1)
  }
  return false
}

function DieFace({
  face,
  spent,
  dimmed,
  empty,
  tumbling,
  locked,
}: {
  face: number | null
  spent: boolean
  dimmed: boolean
  empty: boolean
  tumbling?: boolean
  /** Still unused, but blocked until a pending bonus is spent. */
  locked?: boolean
}) {
  const className = [
    'die-face',
    spent ? 'die-face--spent' : '',
    dimmed ? 'die-face--dimmed' : '',
    empty ? 'die-face--empty' : '',
    tumbling ? 'die-face--tumbling' : '',
    locked ? 'die-face--locked' : '',
  ]
    .filter(Boolean)
    .join(' ')

  if (empty || face === null) {
    return (
      <span className={className} aria-label="Die not rolled">
        <span className="die-face-empty-mark">?</span>
      </span>
    )
  }

  const pips = DIE_PIP_LAYOUTS[face] ?? []
  const lockNote = locked ? ' (play bonus first)' : ''
  return (
    <span
      className={className}
      aria-label={`Die: ${face}${spent ? ' (used)' : ''}${lockNote}`}
    >
      {pips.map((cell) => (
        <span
          key={cell}
          className="die-pip"
          style={{ gridArea: `p${cell}` }}
        />
      ))}
    </span>
  )
}

function BonusFace({ value }: { value: number }) {
  return (
    <span className="die-face die-face--bonus" aria-label={`Bonus +${value}`}>
      <span className="die-bonus-label">+{value}</span>
    </span>
  )
}

export default function PlayerDice({
  seat,
  color,
  playerNumber,
  isActive,
  finished = false,
  phase,
  lastRoll,
  remainingDice,
  showSpent,
  dimPrevious,
  consecutiveDoubles,
  isRolling,
  allowRoll,
  onRoll,
}: Props) {
  const canRoll =
    !finished && isActive && phase === 'rolling' && allowRoll && !isRolling
  const showArrow = canRoll
  // Roll prompt (arrow): clear prior score → "?". Tumble uses lastRoll + CSS.
  const faces: [number | null, number | null] =
    canRoll || !lastRoll ? [null, null] : lastRoll

  const bonusValues =
    isActive && phase === 'moving' && !isRolling
      ? remainingDice.filter(isBonusValue)
      : []
  const bonusPending = bonusValues.length > 0

  const slotClass = [
    'board-dice-slot',
    `board-dice-slot--${seat}`,
    isActive ? 'board-dice-slot--active' : '',
    finished ? 'board-dice-slot--finished' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const arrowClass = [
    'dice-roll-arrow',
    `dice-roll-arrow--${seat}`,
    showArrow ? 'dice-roll-arrow--visible' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const bubbleClass = [
    'dice-bubble',
    canRoll ? 'dice-bubble--rollable' : '',
    showArrow ? 'dice-bubble--roll-prompt' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={slotClass}>
      <div className="player-dice-row">
        {!finished ? (
          <div className="dice-bubble-wrap">
            <svg
              className={arrowClass}
              viewBox="0 0 100 110"
              preserveAspectRatio="none"
              aria-hidden
            >
              <defs>
                <linearGradient
                  id={`dice-arrow-grad-${seat}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="var(--arrow-grad-top)" />
                  <stop offset="100%" stopColor="var(--arrow-grad-bottom)" />
                </linearGradient>
              </defs>
              <path
                className="dice-roll-arrow__border"
                d="M50 2 L96 40 H74 V108 H26 V40 H4 Z"
              />
              <path
                className="dice-roll-arrow__fill"
                d="M50 5 L91 40 H71 V105 H29 V40 H9 Z"
                fill={`url(#dice-arrow-grad-${seat})`}
              />
            </svg>
            <button
              type="button"
              className={bubbleClass}
              onClick={canRoll ? onRoll : undefined}
              disabled={!canRoll}
              aria-label={
                canRoll
                  ? `Player ${playerNumber}: roll dice`
                  : `Player ${playerNumber} dice`
              }
            >
              <div className="dice-faces">
                <DieFace
                  face={faces[0]}
                  spent={
                    !isRolling &&
                    showSpent &&
                    lastRoll !== null &&
                    dieSpent(0, lastRoll, remainingDice)
                  }
                  locked={
                    bonusPending &&
                    showSpent &&
                    lastRoll !== null &&
                    !dieSpent(0, lastRoll, remainingDice)
                  }
                  dimmed={!isRolling && dimPrevious}
                  empty={!isRolling && faces[0] === null}
                  tumbling={isRolling}
                />
                <DieFace
                  face={faces[1]}
                  spent={
                    !isRolling &&
                    showSpent &&
                    lastRoll !== null &&
                    dieSpent(1, lastRoll, remainingDice)
                  }
                  locked={
                    bonusPending &&
                    showSpent &&
                    lastRoll !== null &&
                    !dieSpent(1, lastRoll, remainingDice)
                  }
                  dimmed={!isRolling && dimPrevious}
                  empty={!isRolling && faces[1] === null}
                  tumbling={isRolling}
                />
                {bonusValues.map((value, i) => (
                  <BonusFace key={`bonus-${i}-${value}`} value={value} />
                ))}
              </div>
            </button>
          </div>
        ) : null}

        <div className="player-dice-identity">
          <span
            className={`player-avatar player-avatar--${color}`}
            aria-hidden
          />
          <p className="player-dice-name">
            <span className="player-dice-name-label">
              Player {playerNumber}
              {isActive && consecutiveDoubles > 0 ? (
                <span className="dice-doubles"> · ×{consecutiveDoubles}</span>
              ) : null}
            </span>
          </p>
        </div>
      </div>
    </div>
  )
}
