import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { emptyMatchStats, recordCapture, type MatchStats } from '../game/matchStats'
import HistoryPanel from './HistoryPanel'
import WinScreen from './WinScreen'

function statsWithCapture(): MatchStats {
  // Red (0) captures Blue (1) on turn 2.
  let stats = emptyMatchStats(2)
  stats = {
    ...stats,
    timeline: [
      { rolls: 0, progress: [0, 0] },
      { rolls: 2, progress: [5, 4] },
    ],
  }
  stats = recordCapture(stats, 0, 1)
  return {
    ...stats,
    timeline: [...stats.timeline, { rolls: 4, progress: [12, 0] }],
  }
}

describe('HistoryPanel', () => {
  it('shows chart, awards and key moments; a moment highlights its marker', () => {
    render(
      <HistoryPanel
        matchStats={statsWithCapture()}
        colors={['red', 'blue']}
        names={['Red', 'Blue']}
        finished={false}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByRole('dialog', { name: 'Match history' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Progress toward victory/ })).toBeInTheDocument()
    expect(screen.getByText('Awards so far')).toBeInTheDocument()
    expect(screen.getByText('Most captures')).toBeInTheDocument()

    const moment = screen.getByRole('button', { name: /Red captured a piece of Blue/ })
    expect(moment).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(moment)
    expect(moment).toHaveAttribute('aria-pressed', 'true')
    expect(
      screen.getByText('Turn 2: Red captured a piece of Blue', {
        selector: '.history-chart-detail',
      }),
    ).toBeInTheDocument()
  })

  it('explains empty sections early in the match', () => {
    render(
      <HistoryPanel
        matchStats={emptyMatchStats(2)}
        colors={['red', 'blue']}
        names={['Red', 'Blue']}
        finished
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText('Awards')).toBeInTheDocument()
    expect(screen.getByText('The chart appears after the first moves.')).toBeInTheDocument()
    expect(screen.getByText('Nothing notable yet.')).toBeInTheDocument()
  })
})

describe('WinScreen', () => {
  it('offers the match history instead of embedding it', () => {
    const onShowHistory = vi.fn()
    render(
      <WinScreen standings={['red', 'blue']} onShowHistory={onShowHistory} onNewGame={vi.fn()} />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Match history' }))
    expect(onShowHistory).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('img', { name: /Progress toward victory/ })).toBeNull()
  })
})
