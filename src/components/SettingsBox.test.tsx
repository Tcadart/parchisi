import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_BOARD_SETTINGS } from '../game/boardSettings'
import SettingsBox from './SettingsBox'

describe('SettingsBox', () => {
  it('renders Neness Mode bound to easyRoll', () => {
    const onChange = vi.fn()
    render(
      <SettingsBox
        settings={{ ...DEFAULT_BOARD_SETTINGS, easyRoll: true }}
        onChange={onChange}
        onClose={vi.fn()}
      />,
    )
    const checkbox = screen.getByRole('checkbox', { name: /Neness Mode/i })
    expect(checkbox).toBeChecked()
    fireEvent.click(checkbox)
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ easyRoll: false }),
    )
  })

  it('renders Speedfast unchecked by default and toggles onChange', () => {
    const onChange = vi.fn()
    render(
      <SettingsBox
        settings={{ ...DEFAULT_BOARD_SETTINGS, speedfast: false }}
        onChange={onChange}
        onClose={vi.fn()}
      />,
    )
    const checkbox = screen.getByRole('checkbox', { name: /Speedfast/i })
    expect(checkbox).not.toBeChecked()
    fireEvent.click(checkbox)
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ speedfast: true }),
    )
  })

  it('renders Easy entropy unchecked by default and toggles onChange', () => {
    const onChange = vi.fn()
    render(
      <SettingsBox
        settings={{ ...DEFAULT_BOARD_SETTINGS, easyEntropy: false }}
        onChange={onChange}
        onClose={vi.fn()}
      />,
    )
    const checkbox = screen.getByRole('checkbox', { name: /Easy entropy/i })
    expect(checkbox).not.toBeChecked()
    fireEvent.click(checkbox)
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ easyEntropy: true }),
    )
  })
})
