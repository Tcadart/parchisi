import { regularRules } from './regular'
import type { RuleRegistry, RuleSet, VariantId } from './types'

export type { RuleSet, VariantId } from './types'
export {
  regularRules,
  CAPTURE_BONUS,
  FINISH_BONUS,
  HOME_LENGTH,
  MAX_CONSECUTIVE_DOUBLES,
  NEST_EXIT_VALUE,
  PIECES_PER_PLAYER,
  EXIT_SQUARES,
  applyDoublesPenalty,
  forcedBlockadeBreakMove,
  forcedNestExitMove,
  hasForcedBlockadeBreak,
  isBonusValue,
  isDoublesPenaltyPending,
  pathCells,
} from './regular'

export const RULES: RuleRegistry = {
  regular: regularRules,
}

export const DEFAULT_VARIANT: VariantId = 'regular'

export function getRules(id: VariantId = DEFAULT_VARIANT): RuleSet {
  return RULES[id]
}
