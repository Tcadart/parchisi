/** Player / nest colors matching the classic Parchís board. */
export const COLORS = {
  red: '#FF1D25',
  blue: '#3FA9F5',
  yellow: '#FCEE21',
  green: '#7AC943',
  safe: '#D9D9D9',
  safeStar: '#6B6B6B',
  border: '#754C24',
  ink: '#4A4A4A',
  board: '#FFFFFF',
} as const

export type PlayerColor = 'red' | 'blue' | 'yellow' | 'green'

export const PLAYER_COLORS: PlayerColor[] = ['red', 'blue', 'yellow', 'green']

/** Cells along each cross arm outside the center hub. */
export const ARM_LENGTH = 8

/** Center hub is a square of this size. */
export const CENTER_SIZE = 3

/** Full board: two arms + center (classic = 19). */
export const GRID = ARM_LENGTH * 2 + CENTER_SIZE

/** First index of the center band. */
export const CENTER_START = ARM_LENGTH

/** Last index of the center band. */
export const CENTER_END = ARM_LENGTH + CENTER_SIZE - 1

/** Middle column/row of the board (home corridors + goal). */
export const MID = ARM_LENGTH + Math.floor(CENTER_SIZE / 2)

/** Main track length (display numbers 1–68). */
export const TRACK_LENGTH = 68
