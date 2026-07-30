/** Blur keyboard focus on board / dice / die picker / toolbar play chrome. */
export function blurKeyboardPlayFocus(
  target: EventTarget | null = document.activeElement,
): void {
  if (!(target instanceof HTMLElement) && !(target instanceof SVGElement)) {
    return
  }
  if (
    !target.closest('.board-surface') &&
    !target.closest('.piece-die-popover') &&
    !target.closest('.board-dice') &&
    !target.closest('.player-dice-row') &&
    !target.closest('.toolbar-menu') &&
    !target.classList.contains('settings-cog-btn')
  ) {
    return
  }
  target.blur()
}
