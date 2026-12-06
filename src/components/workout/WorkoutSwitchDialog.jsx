import Modal from '../Modal.jsx'
import { setCounts } from '../../lib/workout.js'

export default function WorkoutSwitchDialog({ session, onEnd, onKeep }) {
  if (!session) return null
  const { done } = setCounts(session)
  return (
    <Modal open onClose={onKeep} title="End this workout?" maxWidth="max-w-sm">
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        {done ? 'What you did will be saved.' : 'Nothing is logged yet.'}
      </p>
      <div className="mt-5 grid gap-2">
        <button className="btn-primary min-h-12" onClick={onKeep}>
          Keep going
        </button>
        <button className="btn-secondary min-h-12" onClick={onEnd}>
          End it
        </button>
      </div>
    </Modal>
  )
}
