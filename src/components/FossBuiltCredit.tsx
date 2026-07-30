import {
  APP_AUTHOR,
  FOSS_URL,
  GITHUB_AUTHOR_URL,
  LOVE_HEART,
} from '../appMeta'

type Props = {
  className?: string
  heartClassName?: string
}

/** Shared FOSS credit line (background + About). */
export default function FossBuiltCredit({
  className,
  heartClassName = 'app-credit-heart',
}: Props) {
  return (
    <p className={className}>
      <a href={FOSS_URL} target="_blank" rel="noopener noreferrer">
        FOSS
      </a>{' '}
      built with <span className={heartClassName}>{LOVE_HEART}</span> in Montreal
      by{' '}
      <a href={GITHUB_AUTHOR_URL} target="_blank" rel="noopener noreferrer">
        {APP_AUTHOR}
      </a>
    </p>
  )
}
