import { getAppBuildLabel } from '../appBuildInfo'
import {
  APP_AUTHOR,
  APP_YEAR,
  GITHUB_AUTHOR_URL,
  GITHUB_REPO_URL,
} from '../appMeta'
import DialogWindow from './DialogWindow'
import FossBuiltCredit from './FossBuiltCredit'

const APP_NAME = 'Parchisi'
const APP_DESCRIPTION =
  'A local hot-seat Parchisi game for 2–4 human players on one device. No AI opponents, no networking - just pass-and-play.'
const APP_LICENSE_NAME = 'GNU GPL v3 (or later)'
const APP_LICENSE_URL = 'https://www.gnu.org/licenses/gpl-3.0.html'
const FREESOUND_URL = 'https://freesound.org'
const APP_FUN_NOTE =
  'Single-page app, vibe-coded in 16 hours - just for fun.'
const APP_DEDICATION =
  'I dedicate this application to Khalid de Tagounite and to Neness my love.'
const APP_BUILD_LABEL = getAppBuildLabel()

type Props = {
  onClose: () => void
}

export default function AboutBox({ onClose }: Props) {
  return (
    <DialogWindow
      title="About"
      titleId="about-title"
      className="about-dialog"
      onClose={onClose}
      closeLabel="Close about"
    >
      <header className="about-hero">
        <p className="about-name">{APP_NAME}</p>
        <p className="about-version">{APP_BUILD_LABEL}</p>
      </header>

      <div className="about-body">
        <p className="about-lead">{APP_DESCRIPTION}</p>

        <div className="about-meta">
          <p>
            Free and open source
            <span className="about-meta-sep" aria-hidden="true">
              ·
            </span>
            © {APP_YEAR}{' '}
            <a
              href={GITHUB_AUTHOR_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {APP_AUTHOR}
            </a>
          </p>
          <p>
            Licensed under the{' '}
            <a
              href={APP_LICENSE_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {APP_LICENSE_NAME}
            </a>
          </p>
          <p className="about-audio">
            Sounds from{' '}
            <a href={FREESOUND_URL} target="_blank" rel="noopener noreferrer">
              Freesound
            </a>
            ; original licenses unknown, not covered by the GPL.
          </p>
        </div>

        <p className="about-fun">{APP_FUN_NOTE}</p>

        <div className="about-links">
          <a
            className="about-link"
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Repository
          </a>
          <a
            className="about-link"
            href={GITHUB_AUTHOR_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Author
          </a>
        </div>

        <FossBuiltCredit className="about-love" heartClassName="about-heart" />

        <p className="about-dedication">{APP_DEDICATION}</p>
      </div>

      <button type="button" className="play-btn settings-done-btn" onClick={onClose}>
        Done
      </button>
    </DialogWindow>
  )
}
