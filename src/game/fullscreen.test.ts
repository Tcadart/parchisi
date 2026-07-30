import { describe, expect, it } from 'vitest'
import { canRequestFullscreen, isTypingTarget } from './fullscreen'

describe('fullscreen helpers', () => {
  it('detects typing targets', () => {
    expect(isTypingTarget(document.createElement('input'))).toBe(true)
    expect(isTypingTarget(document.createElement('textarea'))).toBe(true)
    expect(isTypingTarget(document.createElement('div'))).toBe(false)
  })

  it('reports fullscreen request support in jsdom', () => {
    expect(typeof canRequestFullscreen()).toBe('boolean')
  })
})
