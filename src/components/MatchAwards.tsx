import type { ReactNode } from 'react'
import type { PlayerColor } from '../game/constants'
import { matchMedals, type Medal, type MatchStats } from '../game/matchStats'

type Props = {
  stats: MatchStats
  /** Color per playerIndex. */
  colors: PlayerColor[]
  /** Display name per playerIndex. */
  names: string[]
}

/** Monochrome 24px glyph in the current text color (same family as the menu icons). */
function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg className="history-award-icon" viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  )
}

const AWARDS: Record<
  Medal['kind'],
  { title: string; hint: string; value: (m: Medal) => string; icon: ReactNode }
> = {
  topEater: {
    title: 'Most captures',
    hint: 'Captured the most opponent pieces.',
    value: (m) => String(m.value),
    icon: (
      <Glyph>
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M8.5 8.5l7 7m0-7l-7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </Glyph>
    ),
  },
  mostEaten: {
    title: 'Most pieces lost',
    hint: 'Had the most pieces captured.',
    value: (m) => String(m.value),
    icon: (
      <Glyph>
        <path
          d="M12 4v10m-4-4 4 4 4-4M5 19h14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Glyph>
    ),
  },
  unluckiest: {
    title: 'Lowest rolls',
    hint: 'Lowest dice totals compared with fair dice (fair average: 7). Ties: most 3-doubles penalties.',
    value: (m) => `avg ${m.value.toFixed(1)}`,
    icon: (
      <Glyph>
        <rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="1.8" fill="currentColor" />
      </Glyph>
    ),
  },
}

/** Match awards (most captures, most lost, lowest rolls); live during play. */
export default function MatchAwards({ stats, colors, names }: Props) {
  const medals = matchMedals(stats)
  if (medals.length === 0) {
    return <p className="history-empty">No awards yet: nobody qualifies so far.</p>
  }
  return (
    <ul className="history-awards">
      {medals.map((m) => {
        const award = AWARDS[m.kind]
        return (
          <li key={m.kind} className="history-award" title={award.hint}>
            {award.icon}
            <span className="history-award-title">{award.title}</span>
            <span className="history-award-who">
              {m.players.map((i) => (
                <span key={i} className="history-award-player">
                  <span className={`win-swatch win-swatch--${colors[i] ?? 'red'}`} />
                  {names[i] ?? `Player ${i + 1}`}
                </span>
              ))}
            </span>
            <span className="history-award-value">{award.value(m)}</span>
          </li>
        )
      })}
    </ul>
  )
}
