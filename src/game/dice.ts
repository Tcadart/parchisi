/** Two independent d6. Optional override for tests / seeded play. */
export function rollTwoDice(roll?: [number, number]): [number, number] {
  if (roll) return roll
  return [
    1 + Math.floor(Math.random() * 6),
    1 + Math.floor(Math.random() * 6),
  ]
}

export function isDoubles(roll: [number, number]): boolean {
  return roll[0] === roll[1]
}

/**
 * Easy entropy mercy roll: always includes nestExitFace; other die random
 * (or `second` when provided for tests). Doubles nestExitFace-nestExitFace remain possible.
 */
export function rollNestExitMercyDice(
  nestExitFace: number,
  second?: number,
): [number, number] {
  const other =
    second !== undefined
      ? second
      : 1 + Math.floor(Math.random() * 6)
  return [nestExitFace, other]
}
