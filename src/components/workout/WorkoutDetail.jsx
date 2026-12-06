// A finished workout: totals, records, every exercise, then repeat or delete.

import { useState } from 'react'
import { useApp } from '../../store/AppContext.jsx'
import { TEMPLATES } from '../../lib/exercises.js'
import { describeBest } from '../../lib/workout.js'
import { DAYS_LONG, MONTHS_LONG, fromKey } from '../../lib/date.js'
import Icon from '../Icon.jsx'
import Modal from '../Modal.jsx'
import ConfirmDialog from '../ConfirmDialog.jsx'
import { EFFORT } from './WorkoutSummary.jsx'
import { routineFromWorkout } from '../../lib/workout-history.js'
import EditWorkout from './EditWorkout.jsx'

export default function WorkoutDetail({ workout: initialWorkout, onClose, onRepeat }) {
  const { state, dispatch, toast } = useApp()
  const [confirm, setConfirm] = useState(false)
  const [editing, setEditing] = useState(false)
  const [corrected, setCorrected] = useState(null)
  if (!initialWorkout) return null
  const workout =
    state.workouts.find((w) => w.id === initialWorkout.id) ||
    (corrected?.id === initialWorkout.id ? corrected : initialWorkout)
  const routine =
    (workout.kind !== 'baseline' && state.routines.find((r) => r.id === workout.routineId)) ||
    TEMPLATES.find((t) => t.id === workout.routineId) ||
    routineFromWorkout(workout, state.settings.weightUnit)
  const effort = EFFORT.find((e) => e.value === workout.effort)
  const d = fromKey(workout.date)
  return (
    <>
      <Modal
        open={!confirm && !editing}
        onClose={onClose}
        title={workout.name}
        subtitle={`${DAYS_LONG[d.getDay()]}, ${MONTHS_LONG[d.getMonth()]} ${d.getDate()}`}
        footer={
          <div className="flex gap-2">
            <button
              onClick={() => setConfirm(true)}
              className="icon-btn h-[50px] w-[50px] bg-surface2 text-danger"
              aria-label="Delete workout"
            >
              <Icon name="trash" size={18} />
            </button>
            {routine && onRepeat && (
              <button onClick={() => onRepeat(routine)} className="btn-primary h-[50px] flex-1">
                <Icon name="repeat" size={17} />
                Do it again
              </button>
            )}
          </div>
        }
      >
        <ul className="mt-3">
          {workout.exercises.map((e, i) => (
            <li
              key={`${e.exId}-${i}`}
              className={`flex items-center justify-between gap-3 py-3 ${i ? 'border-t border-line' : ''}`}
            >
              <span className="text-[17px] font-bold leading-tight">{e.name}</span>
              <span
                className={`shrink-0 font-semibold ${workout.records?.some((r) => r.exId === e.exId) ? 'text-accent' : 'text-muted'}`}
              >
                {describeBest(e, workout.unit)}
              </span>
            </li>
          ))}
        </ul>
        <button className="btn-secondary mt-4 min-h-12 w-full" onClick={() => setEditing(true)}>
          <Icon name="edit" size={17} />
          Edit
        </button>

        {(effort || workout.note) && (
          <div className="mt-2 space-y-1 text-[14px] text-ink2">
            {effort && <p>Felt {effort.label.toLowerCase()}</p>}
            {workout.note && <p className="whitespace-pre-wrap">{workout.note}</p>}
          </div>
        )}
      </Modal>
      {editing && (
        <EditWorkout
          workout={workout}
          onClose={() => setEditing(false)}
          onSaved={(w) => {
            setCorrected(w)
            setEditing(false)
          }}
        />
      )}
      <ConfirmDialog
        open={confirm}
        title="Delete this workout?"
        message="It will be gone from your progress."
        onConfirm={() => {
          dispatch({ type: 'DELETE_WORKOUT', id: workout.id })
          toast('Workout deleted', 'info', {
            label: 'Undo',
            onClick: () => dispatch({ type: 'RESTORE_WORKOUT', workout }),
          })
          onClose()
        }}
        onClose={() => setConfirm(false)}
      />
    </>
  )
}
