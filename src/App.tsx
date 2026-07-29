import { useState } from 'react'
import Board from './components/Board'
import SettingsBox from './components/SettingsBox'
import {
  DEFAULT_BOARD_SETTINGS,
  type BoardSettings,
} from './game/boardSettings'

function App() {
  const [settings, setSettings] = useState<BoardSettings>(DEFAULT_BOARD_SETTINGS)

  return (
    <div className="app">
      <h1>Parcheesi</h1>
      <div className="board-frame">
        <Board
          caseNumbers={settings.caseNumbers}
          caseNumberShift={settings.caseNumberShift}
          homeColorCombo={settings.homeColorCombo}
          middleShrink={settings.middleShrink}
        />

      </div>
      <SettingsBox settings={settings} onChange={setSettings} />
    </div>
  )
}

export default App
