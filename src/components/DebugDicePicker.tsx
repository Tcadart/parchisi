import { useState } from 'react'
import { DIE_PIP_LAYOUTS } from './diePips'

const DIE_FACES = [1, 2, 3, 4, 5, 6] as const

function randomDie(): number {
  return 1 + Math.floor(Math.random() * 6)
}

function resolveRoll(
  dieA: number | null,
  dieB: number | null,
): [number, number] {
  return [dieA ?? randomDie(), dieB ?? randomDie()]
}

type Props = {
  onConfirm: (roll: [number, number]) => void
  onCancel: () => void
}

function PickDieFace({ face }: { face: number }) {
  const pips = DIE_PIP_LAYOUTS[face] ?? []
  return (
    <span className="die-face" aria-hidden="true">
      {pips.map((cell) => (
        <span
          key={cell}
          className="die-pip"
          style={{ gridArea: `p${cell}` }}
        />
      ))}
    </span>
  )
}

export default function DebugDicePicker({ onConfirm, onCancel }: Props) {
  const [selected, setSelected] = useState<[number | null, number | null]>([
    null,
    null,
  ])

  function pick(slot: 0 | 1, face: number) {
    const nextFace = selected[slot] === face ? null : face
    const next: [number | null, number | null] =
      slot === 0 ? [nextFace, selected[1]] : [selected[0], nextFace]

    if (nextFace !== null && next[0] !== null && next[1] !== null) {
      onConfirm([next[0], next[1]])
      return
    }
    setSelected(next)
  }

  return (
    <div
      className="settings-overlay"
      role="presentation"
      onClick={onCancel}
    >
      <div
        className="settings-dialog debug-dice-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="debug-dice-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="settings-dialog-header">
          <h2 id="debug-dice-title" className="settings-dialog-title">
            Debug dice
          </h2>
          <button
            type="button"
            className="settings-close-btn"
            onClick={onCancel}
            aria-label="Cancel debug roll"
          >
            ×
          </button>
        </div>

        <p className="settings-hint">
          Pick both faces to roll now. Leave any blank and press Roll for
          random.
        </p>

        <div className="debug-dice-rows">
          {([0, 1] as const).map((slot) => (
            <div
              key={slot}
              className="debug-dice-row"
              role="group"
              aria-label={`Die ${slot + 1}`}
            >
              {DIE_FACES.map((face) => {
                const isSelected = selected[slot] === face
                return (
                  <button
                    key={face}
                    type="button"
                    className={
                      isSelected
                        ? 'debug-die-pick debug-die-pick--selected'
                        : 'debug-die-pick'
                    }
                    aria-pressed={isSelected}
                    aria-label={`Die ${slot + 1}: ${face}`}
                    onClick={() => pick(slot, face)}
                  >
                    <PickDieFace face={face} />
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        <div className="confirm-actions">
          <button type="button" className="settings-btn" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="play-btn"
            onClick={() => onConfirm(resolveRoll(selected[0], selected[1]))}
          >
            Roll
          </button>
        </div>
      </div>
    </div>
  )
}
