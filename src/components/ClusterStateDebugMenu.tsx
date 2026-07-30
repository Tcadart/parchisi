import { useState, type ComponentProps } from 'react'
import PlayerDice from './PlayerDice'

type ClusterProps = ComponentProps<typeof PlayerDice>
type PresetId =
  | 'off'
  | 'roll-prompt'
  | 'rolling-tumble'
  | 'roll-locked'
  | 'moving-both'
  | 'moving-one-spent'
  | 'moving-plus-10'
  | 'moving-plus-20'
  | 'moving-bonus-only'
  | 'doubles-x1'
  | 'doubles-x2-prompt'
  | 'doubles-x2-orange'
  | 'doubles-x3-prompt'
  | 'doubles-x3-red'
  | 'waiting-dimmed'
  | 'waiting-empty'
  | 'finished'

const PRESET_OPTIONS: { id: PresetId; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'roll-prompt', label: 'Roll prompt' },
  { id: 'rolling-tumble', label: 'Rolling (tumble)' },
  { id: 'roll-locked', label: 'Roll locked' },
  { id: 'moving-both', label: 'Moving — both live' },
  { id: 'moving-one-spent', label: 'Moving — one spent' },
  { id: 'moving-plus-10', label: 'Moving — +10' },
  { id: 'moving-plus-20', label: 'Moving — +20' },
  { id: 'moving-bonus-only', label: 'Moving — bonus only' },
  { id: 'doubles-x1', label: 'Moving — ×1 green' },
  { id: 'doubles-x2-prompt', label: 'Roll prompt — ×2 green' },
  { id: 'doubles-x2-orange', label: 'Moving — ×2 orange' },
  { id: 'doubles-x3-prompt', label: 'Roll prompt — ×3 orange' },
  { id: 'doubles-x3-red', label: 'Penalty — ×3 red flash' },
  { id: 'waiting-dimmed', label: 'Waiting — dimmed prior' },
  { id: 'waiting-empty', label: 'Waiting — empty' },
  { id: 'finished', label: 'Finished' },
]

const BASE: ClusterProps = {
  seat: 'nw',
  color: 'yellow',
  playerNumber: 1,
  isActive: true,
  finished: false,
  phase: 'rolling',
  lastRoll: null,
  remainingDice: [],
  showSpent: false,
  dimPrevious: false,
  consecutiveDoubles: 0,
  isRolling: false,
  allowRoll: true,
  onRoll: () => {},
}

const PRESETS: Record<Exclude<PresetId, 'off'>, ClusterProps> = {
  'roll-prompt': {
    ...BASE,
    isActive: true,
    phase: 'rolling',
    lastRoll: null,
    remainingDice: [],
    showSpent: false,
    dimPrevious: false,
    isRolling: false,
    allowRoll: true,
  },
  'rolling-tumble': {
    ...BASE,
    isActive: true,
    phase: 'rolling',
    lastRoll: [3, 5],
    remainingDice: [3, 5],
    showSpent: false,
    dimPrevious: false,
    isRolling: true,
    allowRoll: false,
  },
  'roll-locked': {
    ...BASE,
    isActive: true,
    phase: 'rolling',
    // Prior score present but locked: faces stay "?" (roll-prompt look).
    lastRoll: [2, 4],
    remainingDice: [],
    showSpent: false,
    dimPrevious: false,
    isRolling: false,
    allowRoll: false,
  },
  'moving-both': {
    ...BASE,
    isActive: true,
    phase: 'moving',
    lastRoll: [4, 6],
    remainingDice: [4, 6],
    showSpent: true,
    dimPrevious: false,
    isRolling: false,
    allowRoll: false,
  },
  'moving-one-spent': {
    ...BASE,
    isActive: true,
    phase: 'moving',
    lastRoll: [4, 6],
    remainingDice: [6],
    showSpent: true,
    dimPrevious: false,
    isRolling: false,
    allowRoll: false,
  },
  'moving-plus-10': {
    ...BASE,
    isActive: true,
    phase: 'moving',
    lastRoll: [4, 6],
    remainingDice: [4, 6, 10],
    showSpent: true,
    dimPrevious: false,
    isRolling: false,
    allowRoll: false,
  },
  'moving-plus-20': {
    ...BASE,
    isActive: true,
    phase: 'moving',
    lastRoll: [4, 6],
    remainingDice: [4, 6, 20],
    showSpent: true,
    dimPrevious: false,
    isRolling: false,
    allowRoll: false,
  },
  'moving-bonus-only': {
    ...BASE,
    isActive: true,
    phase: 'moving',
    lastRoll: [4, 6],
    remainingDice: [10],
    showSpent: true,
    dimPrevious: false,
    isRolling: false,
    allowRoll: false,
  },
  'doubles-x1': {
    ...BASE,
    isActive: true,
    phase: 'moving',
    lastRoll: [4, 4],
    remainingDice: [4, 4],
    showSpent: true,
    dimPrevious: false,
    consecutiveDoubles: 1,
    isRolling: false,
    allowRoll: false,
  },
  'doubles-x2-prompt': {
    ...BASE,
    isActive: true,
    phase: 'rolling',
    lastRoll: null,
    remainingDice: [],
    showSpent: false,
    dimPrevious: false,
    consecutiveDoubles: 1,
    isRolling: false,
    allowRoll: true,
  },
  'doubles-x2-orange': {
    ...BASE,
    isActive: true,
    phase: 'moving',
    lastRoll: [3, 3],
    remainingDice: [3, 3],
    showSpent: true,
    dimPrevious: false,
    consecutiveDoubles: 2,
    isRolling: false,
    allowRoll: false,
  },
  'doubles-x3-prompt': {
    ...BASE,
    isActive: true,
    phase: 'rolling',
    lastRoll: null,
    remainingDice: [],
    showSpent: false,
    dimPrevious: false,
    consecutiveDoubles: 2,
    isRolling: false,
    allowRoll: true,
  },
  'doubles-x3-red': {
    ...BASE,
    isActive: true,
    phase: 'moving',
    lastRoll: [6, 6],
    remainingDice: [],
    showSpent: false,
    dimPrevious: false,
    consecutiveDoubles: 3,
    isRolling: false,
    allowRoll: false,
    doublesBadgeFlashId: 1,
  },
  'waiting-dimmed': {
    ...BASE,
    isActive: false,
    phase: 'rolling',
    lastRoll: [2, 2],
    remainingDice: [],
    showSpent: false,
    dimPrevious: true,
    isRolling: false,
    allowRoll: false,
  },
  'waiting-empty': {
    ...BASE,
    isActive: false,
    phase: 'rolling',
    lastRoll: null,
    remainingDice: [],
    showSpent: false,
    dimPrevious: false,
    isRolling: false,
    allowRoll: false,
  },
  finished: {
    ...BASE,
    isActive: false,
    finished: true,
    phase: 'rolling',
    lastRoll: null,
    remainingDice: [],
    showSpent: false,
    dimPrevious: false,
    isRolling: false,
    allowRoll: false,
  },
}

export default function ClusterStateDebugMenu() {
  const [presetId, setPresetId] = useState<PresetId>('off')
  const preview = presetId === 'off' ? null : PRESETS[presetId]

  return (
    <div className="cluster-state-debug" aria-label="Cluster state debug">
      <label className="cluster-state-debug-label">
        Cluster state
        <select
          className="cluster-state-debug-select"
          value={presetId}
          onChange={(e) => setPresetId(e.target.value as PresetId)}
        >
          {PRESET_OPTIONS.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {preview ? (
        <div className="cluster-state-debug-preview" key={presetId}>
          <PlayerDice {...preview} />
        </div>
      ) : null}
    </div>
  )
}
