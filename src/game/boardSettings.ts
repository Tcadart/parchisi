import { TRACK_LENGTH } from './constants'
import { HOME_COLOR_COMBO_COUNT } from './homeSeats'

export type CaseNumberMode = 'normal' | 'multi'

/**
 * UI shift 1 applies this former absolute label on physical cell 1
 * (“14 is the new zero”).
 */
export const CASE_NUMBER_SHIFT_ORIGIN = 14

/** Middle-band shrink slider range (0 = current layout; ~arm/home edge at max). */
export const MIDDLE_SHRINK_MAX = 43

export type BoardSettings = {
  caseNumbers: CaseNumberMode
  /**
   * UI shift 1…TRACK_LENGTH. Value 1 is the default (“zero”) and maps to
   * CASE_NUMBER_SHIFT_ORIGIN on physical cell 1.
   */
  caseNumberShift: number
  /** Home color permutation index (1 … HOME_COLOR_COMBO_COUNT); 1 is default. */
  homeColorCombo: number
  /**
   * How much to shrink the center goal square (0…MIDDLE_SHRINK_MAX).
   * 0 keeps the current layout; higher values enlarge track cases.
   */
  middleShrink: number
}

export const DEFAULT_BOARD_SETTINGS: BoardSettings = {
  caseNumbers: 'normal',
  caseNumberShift: 1,
  homeColorCombo: 1,
  middleShrink: MIDDLE_SHRINK_MAX,
}

/** Display label for a physical track cell given the UI shift setting. */
export function shiftedCaseNumber(
  physical: number,
  caseNumberShift: number,
): number {
  const offset =
    (caseNumberShift - 1 + (CASE_NUMBER_SHIFT_ORIGIN - 1)) % TRACK_LENGTH
  return ((physical - 1 + offset) % TRACK_LENGTH) + 1
}

export { HOME_COLOR_COMBO_COUNT }
