import type { PlayerColor } from '../game/constants'
import type { HomeSeat } from '../game/homeSeats'

type Props = {
  seat: HomeSeat
  color: PlayerColor
  /** 1-based display name: Player 1, Player 2, … */
  playerNumber: number
  isActive: boolean
  phase: 'rolling' | 'moving' | 'won'
  lastRoll: [number, number] | null
  remainingDice: number[]
  /** Apply spent-die styling (current player while moving). */
  showSpent: boolean
  /** Grey out a prior turn's roll (inactive seat, or waiting to roll again). */
  dimPrevious: boolean
  consecutiveDoubles: number
  /** UI-only tumble after roll click. */
  isRolling: boolean
  /** False while any seat is mid-tumble (blocks next seat from rolling early). */
  allowRoll: boolean
  onRoll: () => void
}

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
}

function dieSpent(
  faceSlot: 0 | 1,
  lastRoll: [number, number],
  remaining: number[],
): boolean {
  const rem = [...remaining]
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
}: {
  face: number | null
  spent: boolean
  dimmed: boolean
  empty: boolean
  tumbling?: boolean
}) {
  const className = [
    'die-face',
    spent ? 'die-face--spent' : '',
    dimmed ? 'die-face--dimmed' : '',
    empty ? 'die-face--empty' : '',
    tumbling ? 'die-face--tumbling' : '',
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

  const pips = PIP_LAYOUTS[face] ?? []
  return (
    <span
      className={className}
      aria-label={`Die: ${face}${spent ? ' (used)' : ''}`}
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

export default function PlayerDice({
  seat,
  color,
  playerNumber,
  isActive,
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
  const canRoll = isActive && phase === 'rolling' && allowRoll && !isRolling
  const showArrow = canRoll
  // Final faces are already in lastRoll when tumble starts; CSS handles wobble.
  const faces: [number | null, number | null] = lastRoll
    ? lastRoll
    : [null, null]

  const slotClass = [
    'board-dice-slot',
    `board-dice-slot--${seat}`,
    isActive ? 'board-dice-slot--active' : '',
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
        <div className="dice-bubble-wrap">
          <span className={arrowClass} aria-hidden />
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
                dimmed={!isRolling && dimPrevious}
                empty={!isRolling && faces[1] === null}
                tumbling={isRolling}
              />
            </div>
          </button>
        </div>

        <div className="player-dice-identity">
          <span
            className={`player-avatar player-avatar--${color}`}
            aria-hidden
          />
          <p className="player-dice-name">
            Player {playerNumber}
            {isActive && consecutiveDoubles > 0 ? (
              <span className="dice-doubles"> · ×{consecutiveDoubles}</span>
            ) : null}
          </p>
        </div>
      </div>
    </div>
  )
}
