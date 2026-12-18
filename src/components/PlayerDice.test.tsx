import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PlayerDice from './PlayerDice'
import { diceColors } from '../game/playerStyles'

describe('PlayerDice', () => {
  it('exposes the player dice colors to every die state', () => {
    const colors = diceColors('ruby', '#ea4936')
    const { container } = render(
      <PlayerDice
        seat="se"
        color="red"
        playerNumber={1}
        isActive={false}
        phase="rolling"
        lastRoll={[3, 5]}
        remainingDice={[]}
        showSpent={false}
        dimPrevious
        consecutiveDoubles={0}
        isRolling={false}
        allowRoll
        diceColors={colors}
        onRoll={() => {}}
      />,
    )
    const slot = container.querySelector<HTMLElement>('.board-dice-slot')!
    // Base vars drive the spent / dimmed / empty tints in index.css.
    expect(slot.style.getPropertyValue('--dice-from')).toBe(colors.from)
    expect(slot.style.getPropertyValue('--dice-to')).toBe(colors.to)
    expect(slot.style.getPropertyValue('--die-pip')).toBe(colors.pip)
    expect(container.querySelectorAll('.die-face--dimmed').length).toBe(2)
  })
})
