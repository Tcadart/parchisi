import { PLAYER_COLORS, type PlayerColor } from './constants'

/** Fixed board corners / home corridors (independent of paint color). */
export type HomeSeat = 'nw' | 'ne' | 'se' | 'sw'

export const HOME_SEATS: HomeSeat[] = ['nw', 'ne', 'se', 'sw']

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [items.slice()]
  const out: T[][] = []
  for (let i = 0; i < items.length; i++) {
    const rest = items.filter((_, j) => j !== i)
    for (const perm of permutations(rest)) {
      out.push([items[i], ...perm])
    }
  }
  return out
}

/** Absolute index (1-based) that should appear as combo 1 in the UI. */
const HOME_COLOR_ORIGIN = 19

const ALL_HOME_COLOR_COMBOS = permutations(PLAYER_COLORS)

/** All 4! = 24 assignments; rotated so former #{HOME_COLOR_ORIGIN} is combo 1. */
export const HOME_COLOR_COMBOS: PlayerColor[][] = (() => {
  const start = HOME_COLOR_ORIGIN - 1
  return [
    ...ALL_HOME_COLOR_COMBOS.slice(start),
    ...ALL_HOME_COLOR_COMBOS.slice(0, start),
  ]
})()

export const HOME_COLOR_COMBO_COUNT = HOME_COLOR_COMBOS.length

/** Default seat → color (combo 1). */
export const DEFAULT_SEAT_COLORS: Record<HomeSeat, PlayerColor> = {
  nw: HOME_COLOR_COMBOS[0][0],
  ne: HOME_COLOR_COMBOS[0][1],
  se: HOME_COLOR_COMBOS[0][2],
  sw: HOME_COLOR_COMBOS[0][3],
}

export function seatColorsForCombo(
  combo: number,
): Record<HomeSeat, PlayerColor> {
  const index =
    (((combo - 1) % HOME_COLOR_COMBO_COUNT) + HOME_COLOR_COMBO_COUNT) %
    HOME_COLOR_COMBO_COUNT
  const colors = HOME_COLOR_COMBOS[index]
  return {
    nw: colors[0],
    ne: colors[1],
    se: colors[2],
    sw: colors[3],
  }
}
