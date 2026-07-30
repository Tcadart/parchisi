import { useEffect, useRef, useState } from 'react'
import {
  APP_AUTHOR,
  FOSS_URL,
  GITHUB_AUTHOR_URL,
  LOVE_HEART,
  WELL_FUNDRAISER_URL,
} from '../appMeta'
import type { CreditMessageId } from '../creditMessages'

/** Half of the fade cycle (out, then in). Keep in sync with CSS. */
export const CREDIT_FADE_MS = 350

type Props = {
  messageId: CreditMessageId
}

function CreditMessageBody({ messageId }: Props) {
  switch (messageId) {
    case 'well':
      return (
        <a
          href={WELL_FUNDRAISER_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          Help my friend to dig his water well! 🇲🇦 ☀️
        </a>
      )
    case 'foss':
      return (
        <>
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
        </>
      )
    case 'linux':
      return 'You should also try Linux ;)'
    case 'nice':
      return 'You are nice'
    case 'play':
      return "Sure, let's play"
    case 'smarter':
      return 'This game is smarter than you think'
    case 'blockade':
      return 'Break the blockade!'
    case 'nest':
      return 'Straight to the nest!'
    case 'arrow':
      return 'Follow the green Arrow'
  }
}

export default function AppCredit({ messageId }: Props) {
  const [displayedId, setDisplayedId] = useState(messageId)
  const [fading, setFading] = useState(false)
  const fadeTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (messageId === displayedId) return

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (reduceMotion) {
      setDisplayedId(messageId)
      setFading(false)
      return
    }

    setFading(true)
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current)
    }
    fadeTimerRef.current = window.setTimeout(() => {
      fadeTimerRef.current = null
      setDisplayedId(messageId)
      setFading(false)
    }, CREDIT_FADE_MS)

    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current)
        fadeTimerRef.current = null
      }
    }
  }, [messageId, displayedId])

  const lineClass = [
    'app-credit-line',
    fading ? 'app-credit-line--fading' : '',
  ]
    .filter(Boolean)
    .join(' ')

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
        <p className={lineClass}>
          <CreditMessageBody messageId={displayedId} />
        </p>
      </aside>
    </>
  )
}
