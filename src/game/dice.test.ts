/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { isDoubles, rollTwoDice } from './dice'

describe('rollTwoDice', () => {
  it('returns the override pair', () => {
    expect(rollTwoDice([3, 5])).toEqual([3, 5])
  })
})

describe('isDoubles', () => {
  it('is true when both faces match', () => {
    expect(isDoubles([4, 4])).toBe(true)
  })

  it('is false when faces differ', () => {
    expect(isDoubles([4, 5])).toBe(false)
  })
})
