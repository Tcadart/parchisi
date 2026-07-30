import {
  APP_AUTHOR,
  FOSS_URL,
  GITHUB_AUTHOR_URL,
  LOVE_HEART,
  WELL_FUNDRAISER_URL,
} from '../appMeta'

export default function AppCredit() {
  return (
    <>
      <aside className="app-credit app-credit--tl" aria-label="Support">
        <p className="app-credit-line">
          <a
            href={WELL_FUNDRAISER_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Help my friend to dig his water well! 🇲🇦 ☀️
          </a>
        </p>
      </aside>
      <aside className="app-credit app-credit--br" aria-label="Credits">
        <p className="app-credit-line">
          <a
            href={GITHUB_AUTHOR_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {APP_AUTHOR}
          </a>{' '}
          <span className="app-credit-heart">{LOVE_HEART}</span>{' '}
          <a href={FOSS_URL} target="_blank" rel="noopener noreferrer">
            FOSS
          </a>
        </p>
      </aside>
    </>
  )
}
