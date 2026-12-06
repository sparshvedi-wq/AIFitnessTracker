// Your Home: which cards sit under today's workout.
import { useApp } from '../../store/AppContext.jsx'
import { displayOf } from '../../lib/preferences.js'
import { cardChoices, homeCards } from '../../lib/home-cards.js'
import Modal from '../Modal.jsx'
import { Toggle } from '../Ink.jsx'

export default function CardsSheet({ onClose }) {
  const { state, dispatch } = useApp()
  const on = homeCards(state)
  const save = (cards) =>
    dispatch({ type: 'UPDATE_SETTINGS', patch: { display: { ...displayOf(state), cards } } })
  return (
    <Modal open onClose={onClose} title="Your Home">
      <div className="dash-rows !bg-surface2">
        {cardChoices(state).map(([id, name]) => (
          <div key={id} className="justify-between">
            <span>{name}</span>
            <Toggle
              label={name}
              checked={on.includes(id)}
              onChange={(show) => save(show ? [...on, id] : on.filter((x) => x !== id))}
            />
          </div>
        ))}
      </div>
      <button
        className="btn-ghost mb-1 mt-4 w-full"
        disabled={!displayOf(state).cards}
        onClick={() => save(undefined)}
      >
        Match my answers
      </button>
    </Modal>
  )
}
