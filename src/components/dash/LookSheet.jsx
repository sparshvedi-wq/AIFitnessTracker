// Your look: the app's color, lettering and light or dark, with a live preview.
import { useApp } from '../../store/AppContext.jsx'
import { displayOf } from '../../lib/preferences.js'
import { LOOK_COLORS, LOOK_LETTERS, lookOf } from '../../lib/look.js'
import Modal from '../Modal.jsx'
import { Segmented } from '../Ink.jsx'
import { figureFor } from './HomeHero.jsx'

export default function LookSheet({ onClose }) {
  const { state, dispatch } = useApp()
  const { settings } = state
  const look = lookOf(settings)
  const save = (patch) =>
    dispatch({ type: 'UPDATE_SETTINGS', patch: { display: { ...displayOf(state), ...patch } } })
  const own = settings.display?.color || settings.display?.letters
  return (
    <Modal open onClose={onClose} title="Your look">
      <div className="dash-panel h-[170px]" aria-hidden="true">
        <span className="big block text-[46px] leading-[0.94]">
          Full
          <br />
          body
        </span>
        <img className="panel-figure" src={figureFor(settings.training.goal)} alt="" />
      </div>
      <div className="look-colors" role="radiogroup" aria-label="Color">
        {LOOK_COLORS.map(([id, name, hex]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={look.color === id}
            aria-label={name}
            style={{ background: hex }}
            onClick={() => save({ color: id })}
          />
        ))}
      </div>
      <Segmented
        className="mt-7"
        label="Lettering"
        value={look.letters}
        onChange={(letters) => save({ letters })}
        options={LOOK_LETTERS}
      />
      <Segmented
        className="mt-3"
        label="Light or dark"
        value={settings.theme || 'system'}
        onChange={(theme) => dispatch({ type: 'UPDATE_SETTINGS', patch: { theme } })}
        options={[
          ['system', 'Auto'],
          ['light', 'Light'],
          ['dark', 'Dark'],
        ]}
      />
      <button
        className="btn-ghost mb-1 mt-4 w-full"
        disabled={!own}
        onClick={() => save({ color: undefined, letters: undefined })}
      >
        Match my answers
      </button>
    </Modal>
  )
}
