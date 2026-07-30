import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Board from './Board'
import { regularRules } from '../game/rules'

describe('Board', () => {
  it('renders the board with nest pieces', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    const { container } = render(<Board game={game} />)
    expect(
      screen.getByRole('group', { name: 'Parchisi board' }),
    ).toBeInTheDocument()
    expect(container.querySelectorAll('.piece').length).toBe(8)
  })

  it('exposes playable pieces as buttons and activates on Enter', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    const onPieceClick = vi.fn()
    render(
      <Board
        game={game}
        playablePieceIndexes={new Set([0])}
        selectedPieceIndex={0}
        onPieceClick={onPieceClick}
        keyboardAssist
      />,
    )

    const piece = screen.getByRole('button', { name: /Blue piece 1/i })
    expect(piece).toBeInTheDocument()
    expect(piece).toHaveClass('piece--selected')
    expect(piece.querySelector('.piece-selected-ring')).toBeTruthy()
    // Opponent nest pieces stay non-interactive.
    expect(screen.queryAllByRole('button', { name: /piece/i })).toHaveLength(1)

    fireEvent.keyDown(piece, { key: 'Enter' })
    expect(onPieceClick).toHaveBeenCalledWith(0)
  })

  it('hides the cyan selection ring when keyboard assist is off', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    const moveA = {
      playerIndex: 0,
      pieceIndex: 0,
      value: 3,
      dieIndices: [0],
      to: { kind: 'track' as const, index: 5 },
      captures: null,
    }
    const moveB = {
      playerIndex: 0,
      pieceIndex: 0,
      value: 5,
      dieIndices: [1],
      to: { kind: 'track' as const, index: 7 },
      captures: null,
    }
    render(
      <Board
        game={game}
        playablePieceIndexes={new Set([0])}
        selectedPieceIndex={0}
        pickerMoves={[moveA, moveB]}
        keyboardAssist={false}
      />,
    )

    const piece = screen.getByRole('button', { name: /Blue piece 1/i })
    expect(piece.querySelector('.piece-selected-ring')).toBeNull()
    expect(piece).not.toHaveClass('piece--selected')
  })

  it('does not expose idle pieces as buttons', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    render(<Board game={game} playablePieceIndexes={new Set()} />)
    expect(screen.queryByRole('button', { name: /piece/i })).toBeNull()
  })

  it('cycles selection with arrow keys via onPieceSelect', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    const onPieceSelect = vi.fn()
    const onPieceClick = vi.fn()
    render(
      <Board
        game={game}
        playablePieceIndexes={new Set([0, 1, 2])}
        selectedPieceIndex={0}
        onPieceSelect={onPieceSelect}
        onPieceClick={onPieceClick}
        keyboardAssist
      />,
    )

    const piece0 = screen.getByRole('button', { name: /Blue piece 1/i })
    expect(piece0).toHaveAttribute('tabindex', '0')

    // Nest: 0 TL, 1 TR, 2 BL — Right → TR, Down → BL
    fireEvent.keyDown(piece0, { key: 'ArrowRight' })
    expect(onPieceSelect).toHaveBeenCalledWith(1)
    expect(onPieceClick).not.toHaveBeenCalled()
    expect(piece0.querySelector('.piece-selected-ring--nudge')).toBeTruthy()

    onPieceSelect.mockClear()
    fireEvent.keyDown(piece0, { key: 'ArrowDown' })
    expect(onPieceSelect).toHaveBeenCalledWith(2)
  })

  it('does not nudge the selection ring when only one piece is playable', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    const onPieceSelect = vi.fn()
    render(
      <Board
        game={game}
        playablePieceIndexes={new Set([0])}
        selectedPieceIndex={0}
        onPieceSelect={onPieceSelect}
        keyboardAssist
      />,
    )

    const piece = screen.getByRole('button', { name: /Blue piece 1/i })
    expect(piece.querySelector('.piece-selected-ring')).toBeTruthy()
    fireEvent.keyDown(piece, { key: 'ArrowRight' })
    expect(onPieceSelect).not.toHaveBeenCalled()
    expect(piece.querySelector('.piece-selected-ring--nudge')).toBeNull()
  })

  it('rovers die picker focus with arrow keys', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    const onPickMove = vi.fn()
    const onPieceSelect = vi.fn()
    const moveA = {
      playerIndex: 0,
      pieceIndex: 0,
      value: 3,
      dieIndices: [0],
      to: { kind: 'track' as const, index: 5 },
      captures: null,
    }
    const moveB = {
      playerIndex: 0,
      pieceIndex: 0,
      value: 5,
      dieIndices: [1],
      to: { kind: 'track' as const, index: 7 },
      captures: null,
    }
    const { rerender } = render(
      <Board
        game={game}
        playablePieceIndexes={new Set([0])}
        selectedPieceIndex={0}
        pickerMoves={[moveA, moveB]}
        onPickMove={onPickMove}
        onPieceSelect={onPieceSelect}
        keyboardAssist
      />,
    )

    const menu = screen.getByRole('menu', { name: 'Choose die' })
    const buttons = screen.getAllByRole('menuitem')
    expect(buttons).toHaveLength(2)
    expect(buttons[0]).toHaveFocus()

    fireEvent.keyDown(menu, { key: 'ArrowRight' })
    expect(buttons[1]).toHaveFocus()
    expect(onPieceSelect).not.toHaveBeenCalled()

    // Parent rebuilds pickerMoves (new array identity) — must not snap back to first.
    rerender(
      <Board
        game={game}
        playablePieceIndexes={new Set([0])}
        selectedPieceIndex={0}
        pickerMoves={[
          { ...moveA },
          { ...moveB },
        ]}
        onPickMove={onPickMove}
        onPieceSelect={onPieceSelect}
        keyboardAssist
      />,
    )
    expect(buttons[1]).toHaveFocus()

    fireEvent.keyDown(menu, { key: 'Enter' })
    expect(onPickMove).toHaveBeenCalledWith(moveB)
  })

  it('blurs die picker when keyboard assist turns off', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    const moveA = {
      playerIndex: 0,
      pieceIndex: 0,
      value: 3,
      dieIndices: [0],
      to: { kind: 'track' as const, index: 5 },
      captures: null,
    }
    const moveB = {
      playerIndex: 0,
      pieceIndex: 0,
      value: 5,
      dieIndices: [1],
      to: { kind: 'track' as const, index: 7 },
      captures: null,
    }
    const { rerender } = render(
      <Board
        game={game}
        playablePieceIndexes={new Set([0])}
        selectedPieceIndex={0}
        pickerMoves={[moveA, moveB]}
        onPickMove={vi.fn()}
        keyboardAssist
      />,
    )

    const buttons = screen.getAllByRole('menuitem')
    expect(buttons[0]).toHaveFocus()

    rerender(
      <Board
        game={game}
        playablePieceIndexes={new Set([0])}
        selectedPieceIndex={0}
        pickerMoves={[moveA, moveB]}
        onPickMove={vi.fn()}
        keyboardAssist={false}
      />,
    )
    expect(buttons[0]).not.toHaveFocus()
  })

  it('does not autofocus die picker when keyboard assist is off', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    const moveA = {
      playerIndex: 0,
      pieceIndex: 0,
      value: 3,
      dieIndices: [0],
      to: { kind: 'track' as const, index: 5 },
      captures: null,
    }
    const moveB = {
      playerIndex: 0,
      pieceIndex: 0,
      value: 5,
      dieIndices: [1],
      to: { kind: 'track' as const, index: 7 },
      captures: null,
    }
    render(
      <Board
        game={game}
        playablePieceIndexes={new Set([0])}
        selectedPieceIndex={0}
        pickerMoves={[moveA, moveB]}
        onPickMove={vi.fn()}
        keyboardAssist={false}
      />,
    )

    const buttons = screen.getAllByRole('menuitem')
    expect(buttons[0]).not.toHaveFocus()
  })

  it('does not show die picker when pickerMoves is empty', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    render(
      <Board
        game={game}
        playablePieceIndexes={new Set([0])}
        selectedPieceIndex={0}
        pickerMoves={[]}
      />,
    )
    expect(screen.queryByRole('menu', { name: 'Choose die' })).toBeNull()
  })

  it('calls onEscape on Escape while a piece is selected', () => {
    const game = regularRules.createInitialState(['se', 'nw'])
    const onEscape = vi.fn()
    render(
      <Board
        game={game}
        playablePieceIndexes={new Set([0])}
        selectedPieceIndex={0}
        onEscape={onEscape}
      />,
    )
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onEscape).toHaveBeenCalledTimes(1)
  })
})
