import { describe, expect, it } from 'vitest'
import { blurKeyboardPlayFocus } from './keyboardFocus'

describe('blurKeyboardPlayFocus', () => {
  it('blurs a focused die-picker button', () => {
    const host = document.createElement('div')
    host.className = 'piece-die-popover'
    const btn = document.createElement('button')
    btn.className = 'die-picker-btn'
    host.appendChild(btn)
    document.body.appendChild(host)
    btn.focus()
    expect(btn).toHaveFocus()

    blurKeyboardPlayFocus(btn)
    expect(btn).not.toHaveFocus()
    host.remove()
  })

  it('does not blur unrelated controls', () => {
    const btn = document.createElement('button')
    btn.textContent = 'other'
    document.body.appendChild(btn)
    btn.focus()
    blurKeyboardPlayFocus(btn)
    expect(btn).toHaveFocus()
    btn.remove()
  })
})
