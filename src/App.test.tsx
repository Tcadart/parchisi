import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, String(value))
    },
    removeItem: (key) => {
      map.delete(key)
    },
    key: (index) => [...map.keys()][index] ?? null,
  }
}

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal(
      'AudioContext',
      vi.fn(() => ({
        state: 'running',
        resume: vi.fn(async () => undefined),
        decodeAudioData: vi.fn(async () => ({})),
        createBufferSource: vi.fn(() => ({
          connect: vi.fn(),
          start: vi.fn(),
          buffer: null,
        })),
        destination: {},
      })),
    )
  })

  it('starts a game from the setup screen', () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Start game' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
    expect(document.querySelector('.app--playing')).toBeTruthy()
    expect(screen.getByLabelText('Player dice')).toBeInTheDocument()
  })
})
