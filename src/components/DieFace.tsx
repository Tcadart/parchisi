import { DIE_PIP_LAYOUTS } from './diePips'

type Props = {
  face: number | null
  spent?: boolean
  dimmed?: boolean
  empty?: boolean
  tumbling?: boolean
  /** When set, overrides the default aria-label (e.g. decorative debug picks). */
  'aria-hidden'?: boolean | 'true' | 'false'
}

export default function DieFace({
  face,
  spent = false,
  dimmed = false,
  empty = false,
  tumbling = false,
  'aria-hidden': ariaHidden,
}: Props) {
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
      <span
        className={className}
        aria-hidden={ariaHidden}
        aria-label={ariaHidden ? undefined : 'Die not rolled'}
      >
        <span className="die-face-empty-mark">?</span>
      </span>
    )
  }

  const pips = DIE_PIP_LAYOUTS[face] ?? []
  return (
    <span
      className={className}
      aria-hidden={ariaHidden}
      aria-label={
        ariaHidden ? undefined : `Die: ${face}${spent ? ' (used)' : ''}`
      }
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
