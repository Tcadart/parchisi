import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import DialogWindow from './DialogWindow'

describe('DialogWindow', () => {
  it('calls onClose when Escape is pressed', () => {
    const onClose = vi.fn()
    render(
      <DialogWindow title="Settings" onClose={onClose}>
        <p>Body</p>
      </DialogWindow>,
    )

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('moves focus into the dialog on mount', () => {
    const onClose = vi.fn()
    render(
      <DialogWindow title="Settings" onClose={onClose}>
        <p>Body</p>
      </DialogWindow>,
    )

    const closeBtn = screen.getByRole('button', { name: 'Close' })
    expect(closeBtn).toHaveFocus()
  })
})
