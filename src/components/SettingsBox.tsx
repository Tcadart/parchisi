import {
  ANIMATION_SPEED_MAX,
  ANIMATION_SPEED_MIN,
  MIDDLE_SHRINK_MAX,
  type BoardSettings,
  type CaseNumberMode,
} from '../game/boardSettings'
import { HOME_COLOR_COMBO_COUNT } from '../game/homeSeats'
import { TRACK_LENGTH } from '../game/constants'

type Props = {
  settings: BoardSettings
  onChange: (next: BoardSettings) => void
  onClose: () => void
}

export default function SettingsBox({ settings, onChange, onClose }: Props) {
  const setHomeCombo = (homeColorCombo: number) =>
    onChange({ ...settings, homeColorCombo })

  const nextHomeCombo =
    (settings.homeColorCombo % HOME_COLOR_COMBO_COUNT) + 1

  return (
    <div
      className="settings-overlay"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="settings-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="settings-dialog-header">
          <h2 id="settings-title" className="settings-dialog-title">
            Board settings
          </h2>
          <button
            type="button"
            className="settings-close-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            ×
          </button>
        </div>

        <fieldset className="settings-box">
          <label className="settings-row">
            <span className="settings-label">Case numbers</span>
            <select
              value={settings.caseNumbers}
              onChange={(e) =>
                onChange({
                  ...settings,
                  caseNumbers: e.target.value as CaseNumberMode,
                })
              }
            >
              <option value="normal">normal</option>
              <option value="multi">multi</option>
            </select>
          </label>

          <label className="settings-row">
            <span className="settings-label">
              Number shift
              <span className="settings-value">{settings.caseNumberShift}</span>
            </span>
            <input
              type="range"
              min={1}
              max={TRACK_LENGTH}
              value={settings.caseNumberShift}
              onChange={(e) =>
                onChange({
                  ...settings,
                  caseNumberShift: Number(e.target.value),
                })
              }
            />
          </label>

          <div className="settings-row">
            <label className="settings-label" htmlFor="home-color-combo">
              Home colors
              <span className="settings-value">
                {settings.homeColorCombo}/{HOME_COLOR_COMBO_COUNT}
              </span>
            </label>
            <div className="settings-controls">
              <input
                id="home-color-combo"
                type="range"
                min={1}
                max={HOME_COLOR_COMBO_COUNT}
                value={settings.homeColorCombo}
                onChange={(e) => setHomeCombo(Number(e.target.value))}
              />
              <button
                type="button"
                className="settings-btn"
                onClick={() => setHomeCombo(nextHomeCombo)}
              >
                Swap
              </button>
            </div>
          </div>

          <label className="settings-row">
            <span className="settings-label">
              Middle shrink
              <span className="settings-value">{settings.middleShrink}</span>
            </span>
            <input
              type="range"
              min={0}
              max={MIDDLE_SHRINK_MAX}
              value={settings.middleShrink}
              onChange={(e) =>
                onChange({
                  ...settings,
                  middleShrink: Number(e.target.value),
                })
              }
            />
          </label>

          <label className="settings-row">
            <span className="settings-label">
              Animation speed
              <span className="settings-value">{settings.animationSpeed}</span>
            </span>
            <input
              type="range"
              min={ANIMATION_SPEED_MIN}
              max={ANIMATION_SPEED_MAX}
              value={settings.animationSpeed}
              onChange={(e) =>
                onChange({
                  ...settings,
                  animationSpeed: Number(e.target.value),
                })
              }
            />
          </label>

          <label className="settings-row">
            <span className="settings-label">Sound</span>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) =>
                onChange({
                  ...settings,
                  soundEnabled: e.target.checked,
                })
              }
            />
          </label>

          <label className="settings-row">
            <span className="settings-label">Disabled people</span>
            <input
              type="checkbox"
              checked={settings.easyRoll}
              onChange={(e) =>
                onChange({
                  ...settings,
                  easyRoll: e.target.checked,
                })
              }
            />
          </label>
          {settings.easyRoll ? (
            <p className="settings-hint">
              When it is time to roll, tap anywhere on the board.
            </p>
          ) : null}

          <label className="settings-row">
            <span className="settings-label">Debug mode</span>
            <input
              type="checkbox"
              checked={settings.debugMode}
              onChange={(e) =>
                onChange({
                  ...settings,
                  debugMode: e.target.checked,
                })
              }
            />
          </label>
          {settings.debugMode ? (
            <p className="settings-hint">
              Roll opens a dice picker instead of a random roll.
            </p>
          ) : null}
        </fieldset>

        <button type="button" className="play-btn settings-done-btn" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  )
}
