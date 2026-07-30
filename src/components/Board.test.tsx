import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Board from './Board'
import { regularRules } from '../game/rules'

describe('Board', () => {
  it('renders the board with nest pieces', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    const { container } = render(<Board game={game} />)
    expect(screen.getByRole('img', { name: 'Parchisi board' })).toBeInTheDocument()
    expect(container.querySelectorAll('.piece').length).toBe(8)
  })
})
