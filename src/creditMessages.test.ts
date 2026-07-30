/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import {
  buildCreditCycle,
  CREDIT_CYCLE,
  CREDIT_MESSAGES,
  creditMessageAt,
  creditRoundComplete,
  DEFAULT_CREDIT_WEIGHT,
  INITIAL_CREDIT_INDEX,
  nextCreditIndex,
} from './creditMessages'

describe('buildCreditCycle', () => {
  it('expands each message by its weight', () => {
    expect(buildCreditCycle(CREDIT_MESSAGES)).toEqual([
      'well',
      'well',
      'well',
      'well',
      'foss',
      'linux',
      'nice',
      'play',
      'smarter',
      'blockade',
      'nest',
      'arrow',
    ])
  })

  it('uses default weight 1 for non-boosted messages', () => {
    const boosted = CREDIT_MESSAGES.find((m) => m.id === 'well')
    expect(boosted?.weight).toBe(4)
    for (const message of CREDIT_MESSAGES) {
      if (message.id === 'well') continue
      expect(message.weight).toBe(DEFAULT_CREDIT_WEIGHT)
    }
  })
})

describe('CREDIT_CYCLE', () => {
  it('is length 12 for the default pool', () => {
    expect(CREDIT_CYCLE).toHaveLength(12)
  })
})

describe('nextCreditIndex', () => {
  it('advances and wraps', () => {
    expect(nextCreditIndex(0, 12)).toBe(1)
    expect(nextCreditIndex(11, 12)).toBe(0)
  })

  it('returns 0 for empty cycle', () => {
    expect(nextCreditIndex(3, 0)).toBe(0)
  })
})

describe('creditMessageAt', () => {
  it('reads the expanded cycle with wrap', () => {
    expect(creditMessageAt(0)).toBe('well')
    expect(creditMessageAt(4)).toBe('foss')
    expect(creditMessageAt(12)).toBe('well')
  })
})

describe('INITIAL_CREDIT_INDEX', () => {
  it('points at the FOSS credit for the home screen', () => {
    expect(creditMessageAt(INITIAL_CREDIT_INDEX)).toBe('foss')
  })
})

describe('creditRoundComplete', () => {
  it('is true after every seat has handed off once', () => {
    expect(creditRoundComplete(3, 4)).toBe(false)
    expect(creditRoundComplete(4, 4)).toBe(true)
    expect(creditRoundComplete(2, 2)).toBe(true)
  })

  it('is false when there are no players', () => {
    expect(creditRoundComplete(1, 0)).toBe(false)
  })
})
