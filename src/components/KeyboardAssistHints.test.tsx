import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import KeyboardAssistHints from './KeyboardAssistHints'

describe('KeyboardAssistHints', () => {
  it('marks the matching kbd pressed while the key is held', () => {
    render(<KeyboardAssistHints />)
    const enter = screen.getByText('Enter', { selector: 'kbd' })
    expect(enter).not.toHaveClass('keyboard-assist-kbd--pressed')

    fireEvent.keyDown(window, { key: 'Enter' })
    expect(enter).toHaveClass('keyboard-assist-kbd--pressed')

    fireEvent.keyUp(window, { key: 'Enter' })
    expect(enter).not.toHaveClass('keyboard-assist-kbd--pressed')
  })
})
