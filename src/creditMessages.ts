/** Background corner credit notices (weighted deterministic cycle). */

export type CreditMessageId =
  | 'well'
  | 'foss'
  | 'linux'
  | 'nice'
  | 'play'
  | 'smarter'
  | 'blockade'
  | 'nest'
  | 'arrow'

export type CreditMessage = {
  id: CreditMessageId
  weight: number
}

/** Default weight when a message is not specially boosted. */
export const DEFAULT_CREDIT_WEIGHT = 1

export const CREDIT_MESSAGES: readonly CreditMessage[] = [
  { id: 'well', weight: 4 },
  { id: 'foss', weight: DEFAULT_CREDIT_WEIGHT },
  { id: 'linux', weight: DEFAULT_CREDIT_WEIGHT },
  { id: 'nice', weight: DEFAULT_CREDIT_WEIGHT },
  { id: 'play', weight: DEFAULT_CREDIT_WEIGHT },
  { id: 'smarter', weight: DEFAULT_CREDIT_WEIGHT },
  { id: 'blockade', weight: DEFAULT_CREDIT_WEIGHT },
  { id: 'nest', weight: DEFAULT_CREDIT_WEIGHT },
  { id: 'arrow', weight: DEFAULT_CREDIT_WEIGHT },
]

/** Expand each entry `weight` times into a flat loop. */
export function buildCreditCycle(
  messages: readonly CreditMessage[] = CREDIT_MESSAGES,
): CreditMessageId[] {
  const cycle: CreditMessageId[] = []
  for (const message of messages) {
    for (let i = 0; i < message.weight; i++) {
      cycle.push(message.id)
    }
  }
  return cycle
}

export const CREDIT_CYCLE = buildCreditCycle()

/** Home / setup screen starts on the FOSS credit line. */
export const INITIAL_CREDIT_INDEX = Math.max(0, CREDIT_CYCLE.indexOf('foss'))

export function nextCreditIndex(index: number, length: number): number {
  if (length <= 0) return 0
  return (index + 1) % length
}

/** True once every seat has handed off at least once (one full round). */
export function creditRoundComplete(
  handoffsSinceRotate: number,
  playerCount: number,
): boolean {
  return playerCount > 0 && handoffsSinceRotate >= playerCount
}

export function creditMessageAt(index: number): CreditMessageId {
  const len = CREDIT_CYCLE.length
  if (len === 0) return 'foss'
  return CREDIT_CYCLE[((index % len) + len) % len]!
}
