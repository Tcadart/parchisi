import {
  MIDDLE_SHRINK_MAX,
  type BoardSettings,
  type CaseNumberMode,
} from '../game/boardSettings'
import { HOME_COLOR_COMBO_COUNT } from '../game/homeSeats'
import { TRACK_LENGTH } from '../game/constants'

type Props = {
  settings: BoardSettings
  onChange: (next: BoardSettings) => void
}

export default function SettingsBox({ settings, onChange }: Props) {
  const setHomeCombo = (homeColorCombo: number) =>
    onChange({ ...settings, homeColorCombo })

  const nextHomeCombo =
    (settings.homeColorCombo % HOME_COLOR_COMBO_COUNT) + 1

  return (
    <fieldset className="settings-box">
      <legend>Board settings</legend>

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
    </fieldset>
  )
}
