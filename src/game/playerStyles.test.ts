import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PLAYER_STYLES,
  COLOR_SWATCHES,
  applyPlayerColors,
  colorNameFromHex,
  playerColorName,
  diceColors,
  parsePlayerStyles,
  playerLabel,
  PLAYER_NAME_MAX,
  colorDistance,
  isColorTooClose,
  MIN_PLAYER_COLOR_DISTANCE,
} from './playerStyles'
import { THEMES } from './themes'

describe('parsePlayerStyles', () => {
  it('falls back to defaults for missing or malformed data', () => {
    expect(parsePlayerStyles(undefined)).toEqual(DEFAULT_PLAYER_STYLES)
    expect(parsePlayerStyles('nope')).toEqual(DEFAULT_PLAYER_STYLES)
  })

  it('keeps valid fields and drops invalid ones per player', () => {
    const parsed = parsePlayerStyles({
      red: { color: '#123abc', icon: 'heart', dice: 'gold' },
      blue: { color: 'red', icon: 'skull', dice: 'plaid' },
    })
    expect(parsed.red).toEqual({
      name: null,
      color: '#123abc',
      icon: 'heart',
      dice: 'gold',
    })
    expect(parsed.blue).toEqual(DEFAULT_PLAYER_STYLES.blue)
    expect(parsed.green).toEqual(DEFAULT_PLAYER_STYLES.green)
  })
})

describe('player names', () => {
  it('parses, trims and caps custom names', () => {
    const parsed = parsePlayerStyles({
      red: { name: '  Alice  ' },
      blue: { name: '   ' },
      green: { name: 42 },
      yellow: { name: 'x'.repeat(40) },
    })
    expect(parsed.red.name).toBe('Alice')
    expect(parsed.blue.name).toBeNull()
    expect(parsed.green.name).toBeNull()
    expect(parsed.yellow.name).toHaveLength(PLAYER_NAME_MAX)
  })

  it('labels players by name, else by seat number', () => {
    expect(playerLabel({ ...DEFAULT_PLAYER_STYLES.red, name: 'Bob' }, 2)).toBe('Bob')
    expect(playerLabel(DEFAULT_PLAYER_STYLES.red, 2)).toBe('Player 2')
  })

  it('drops the retired dot icon to the default', () => {
    expect(parsePlayerStyles({ red: { icon: 'dot' } }).red.icon).toBe(
      DEFAULT_PLAYER_STYLES.red.icon,
    )
  })
})

describe('applyPlayerColors', () => {
  it('overrides only players with a custom color', () => {
    const base = THEMES.classic.board
    const palette = applyPlayerColors(base, {
      ...DEFAULT_PLAYER_STYLES,
      green: { ...DEFAULT_PLAYER_STYLES.green, color: '#ff00ff' },
    })
    expect(palette.green).toBe('#ff00ff')
    expect(palette.red).toBe(base.red)
    expect(palette.board).toBe(base.board)
  })
})

describe('color closeness', () => {
  it('measures identical colors as 0 and distinct ones as far apart', () => {
    expect(colorDistance('#e53935', '#E53935')).toBe(0)
    expect(colorDistance('#e53935', '#1e6fd9')).toBeGreaterThan(
      MIN_PLAYER_COLOR_DISTANCE,
    )
  })

  it('blocks look-alikes but allows distinct neighbours', () => {
    const classic = THEMES.classic.board
    // Same hue as the classic red / green players.
    expect(isColorTooClose('#e53935', [classic.red])).toBe(true)
    expect(isColorTooClose('#2e9d4f', [classic.green])).toBe(true)
    expect(isColorTooClose('#6d4c41', ['#5a5a5a'])).toBe(true) // brown vs gray
    // Clearly different on the board.
    expect(isColorTooClose('#fb8c00', ['#fdd835'])).toBe(false) // orange vs yellow
    expect(isColorTooClose('#8e24aa', [classic.red, classic.blue])).toBe(false)
  })

  it('never lets two theme colors of a built-in theme clash', () => {
    for (const theme of Object.values(THEMES)) {
      const { red, blue, yellow, green } = theme.board
      const colors = [red, blue, yellow, green]
      colors.forEach((c, i) => {
        expect(isColorTooClose(c, colors.filter((_, j) => j !== i))).toBe(false)
      })
    }
  })
})

describe('applyPlayerColors conflicts', () => {
  const base = THEMES.classic.board

  it('ignores an override too close to another seated player', () => {
    const palette = applyPlayerColors(base, {
      ...DEFAULT_PLAYER_STYLES,
      // Blue player picks a red: clashes with the red player.
      blue: { ...DEFAULT_PLAYER_STYLES.blue, color: '#e53935' },
    })
    expect(palette.blue).toBe(base.blue)
  })

  it('only checks seated players', () => {
    const styles = {
      ...DEFAULT_PLAYER_STYLES,
      blue: { ...DEFAULT_PLAYER_STYLES.blue, color: '#e53935' },
    }
    // Red is not at the table: the red-ish override is fine.
    expect(applyPlayerColors(base, styles, ['blue', 'yellow']).blue).toBe('#e53935')
    expect(applyPlayerColors(base, styles, ['blue', 'red']).blue).toBe(base.blue)
  })

  it('keeps the earlier seat when two overrides clash', () => {
    const palette = applyPlayerColors(
      base,
      {
        ...DEFAULT_PLAYER_STYLES,
        red: { ...DEFAULT_PLAYER_STYLES.red, color: '#8e24aa' },
        blue: { ...DEFAULT_PLAYER_STYLES.blue, color: '#8e24aa' },
      },
      ['red', 'blue'],
    )
    expect(palette.red).toBe('#8e24aa')
    expect(palette.blue).toBe(base.blue)
  })

  it('re-checks when a dropped override falls back onto an accepted one', () => {
    // Red takes a blue swatch (accepted while blue is purple); blue's purple
    // clashes with green's purple, so blue falls back to its theme blue,
    // which now clashes with red's blue: red must drop too.
    const palette = applyPlayerColors(
      base,
      {
        ...DEFAULT_PLAYER_STYLES,
        green: { ...DEFAULT_PLAYER_STYLES.green, color: '#8e24aa' },
        red: { ...DEFAULT_PLAYER_STYLES.red, color: '#1e6fd9' },
        blue: { ...DEFAULT_PLAYER_STYLES.blue, color: '#8e24aa' },
      },
      ['green', 'red', 'blue'],
    )
    expect(palette.green).toBe('#8e24aa')
    expect(palette.blue).toBe(base.blue)
    expect(palette.red).toBe(base.red)
  })
})

describe('diceColors', () => {
  it('derives the match style from the player color', () => {
    expect(diceColors('match', '#00ff00').to).toBe('#00ff00')
    expect(diceColors('ivory', '#00ff00').to).not.toBe('#00ff00')
  })
})

describe('colorNameFromHex / playerColorName', () => {
  it('names common custom colors', () => {
    expect(colorNameFromHex('#9b30ff')).toBe('Purple')
    expect(colorNameFromHex('#ff8800')).toBe('Orange')
    expect(colorNameFromHex('#ff69b4')).toBe('Pink')
    expect(colorNameFromHex('#000000')).toBe('Black')
    expect(colorNameFromHex('#808080')).toBe('Gray')
    expect(colorNameFromHex('#00a0ff')).toBe('Blue')
    expect(colorNameFromHex('#7b3f00')).toBe('Brown')
  })

  it('uses the identity name without a custom color', () => {
    expect(playerColorName('yellow', DEFAULT_PLAYER_STYLES)).toBe('Yellow')
    const styles = {
      ...DEFAULT_PLAYER_STYLES,
      yellow: { ...DEFAULT_PLAYER_STYLES.yellow, color: '#9b30ff' },
    }
    expect(playerColorName('yellow', styles)).toBe('Purple')
  })
})

describe('COLOR_SWATCHES', () => {
  it('each quick-pick color has its own name', () => {
    const names = COLOR_SWATCHES.map(colorNameFromHex)
    expect(new Set(names).size).toBe(COLOR_SWATCHES.length)
    expect(names).not.toContain('Custom')
  })
})
