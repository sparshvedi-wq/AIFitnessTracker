import { useMemo, useRef, useState } from 'react'
import Modal from '../Modal.jsx'
import { useApp } from '../../store/AppContext.jsx'
import { currentSet, lastPerformance, describeBest } from '../../lib/workout.js'
import { replacementOptions, replaceCurrentExercise, shortenSession } from '../../lib/workout-adjustments.js'
import { applyReplan, previewReplan } from '../../lib/engine/replan.js'
import { profileOf } from '../../lib/planner.js'
import { placesOf } from '../../lib/places.js'
import { finishForTime } from '../../lib/workout-quick-actions.js'

export default function WorkoutAdjustments({ mode, session, onClose, onApply }) {
  const { state, dispatch, toast } = useApp()
  const [remember, setRemember] = useState(false)
  const [minutes, setMinutes] = useState(10)
  const cur = currentSet(session)
  const choices = mode === 'swap' ? replacementOptions(state, session) : []
  const swap = (def) => {
    if (remember && cur)
      dispatch({
        type: 'UPDATE_SETTINGS',
        patch: {
          training: {
            ...state.settings.training,
            replacements: { ...state.settings.training.replacements, [cur.ex.exId]: def.id },
          },
        },
      })
    onApply((s, now) => replaceCurrentExercise(s, def, state, now))
    toast(remember ? 'Swapped from now on' : 'Swapped')
  }
  if (mode === 'place') return <PlaceChange session={session} onClose={onClose} />
  return (
    <Modal
      open
      onClose={onClose}
      title={mode === 'swap' ? 'Swap exercise' : 'How long is left?'}
      footer={
        mode === 'shorten' ? (
          <div className="grid gap-1">
            <button
              className="btn-primary min-h-12 w-full"
              onClick={() => {
                onApply((s, now) => shortenSession(s, minutes, now))
                toast('Shortened', 'info')
              }}
            >
              Shorten it
            </button>
            <button className="btn-ghost min-h-11 w-full" onClick={() => onApply(finishForTime)}>
              Finish now
            </button>
          </div>
        ) : null
      }
    >
      {mode === 'swap' ? (
        <>
          <div className="mt-4 divide-y divide-line">
            {choices.map((def) => {
              const last = lastPerformance(
                state.workouts.filter((w) => w.unit === session.unit),
                def.id,
              )
              return (
                <button key={def.id} onClick={() => swap(def)} className="min-h-16 w-full py-4 text-left">
                  <span className="block text-[16px] font-semibold">{def.name}</span>
                  {last && (
                    <span className="mt-1 block text-[14px] text-muted">
                      {describeBest({ ...def, sets: last.sets }, session.unit)}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          {!choices.length && (
            <p className="mt-5 rounded-tuck bg-surface2 p-4 text-[14px]">Nothing else fits here.</p>
          )}
          <label className="mt-4 flex min-h-12 items-center gap-3 text-[14px]">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Always swap this
          </label>
        </>
      ) : (
        <>
          <fieldset className="mt-5">
            <legend className="sr-only">Time you have left</legend>
            <div className="grid grid-cols-3 gap-2">
              {[5, 10, 15].map((n) => (
                <button
                  key={n}
                  aria-pressed={minutes === n}
                  className={
                    'min-h-14 rounded-2xl border text-[18px] ' +
                    (minutes === n ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface2')
                  }
                  onClick={() => setMinutes(n)}
                >
                  {n} min
                </button>
              ))}
            </div>
          </fieldset>
        </>
      )}
    </Modal>
  )
}

// Change where the rest of this workout happens. Shows what would change,
// then applies it only if the workout hasn't changed in the meantime.
function PlaceChange({ session, onClose }) {
  const { state, dispatch, toast, today } = useApp()
  const profile = profileOf(state)
  const places = placesOf(profile)
  const [location, setLocation] = useState(session.location || profile.location)
  const [attempt, setAttempt] = useState(0)
  const [notice, setNotice] = useState('')
  const applying = useRef(false)
  const live = state.activeWorkout || session
  const preview = useMemo(
    () => previewReplan(state, live, { location }, { today, now: Date.now(), profile }),
    // Recompute when the workout changes or after a stale apply.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.activeWorkout, location, attempt],
  )
  const apply = () => {
    if (applying.current || !preview.ok) return
    applying.current = true
    const result = applyReplan(state.activeWorkout, preview)
    if (result.status === 'stale') {
      applying.current = false
      setNotice('Your workout changed. Check it again.')
      setAttempt((n) => n + 1)
      return
    }
    if (result.status === 'applied') dispatch({ type: 'SET_ACTIVE_WORKOUT', session: result.session })
    toast(`Now at ${preview.placeName}`, 'info')
    onClose()
  }
  const d = preview.ok ? preview.diff : null
  return (
    <Modal
      open
      onClose={onClose}
      title="Where are you now?"
      footer={
        <div className="flex gap-2">
          <button className="btn-secondary min-h-12 flex-1" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary min-h-12 flex-1"
            disabled={!preview.ok || !preview.changed}
            onClick={apply}
          >
            Change
          </button>
        </div>
      }
    >
      <div className="mt-4 space-y-2" role="radiogroup" aria-label="Where are you now?">
        {places.map((p) => (
          <button
            key={p.id}
            role="radio"
            aria-checked={location === p.id}
            onClick={() => {
              setLocation(p.id)
              setNotice('')
            }}
            className={`location-choice ${location === p.id ? 'border-accent bg-accent/10' : 'border-line bg-surface2'}`}
          >
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-[16px] font-semibold">{p.name}</span>
            </span>
          </button>
        ))}
      </div>
      {notice && (
        <p role="status" className="mt-4 rounded-2xl border border-accent/40 p-3 text-[13px]">
          {notice}
        </p>
      )}
      {d && (
        <section className="mt-5" aria-live="polite">
          {!preview.changed && <p className="mt-2 text-[13px] text-muted">Nothing changes.</p>}
          <ul className="mt-2 space-y-2 text-[13px] text-ink2">
            {d.replaced.map((r) => (
              <li key={`r-${r.from}`}>
                {r.fromName} → <span className="font-semibold">{r.toName}</span>
              </li>
            ))}
            {d.removed.map((r) => (
              <li key={`x-${r.exId}`}>{r.name} is left out</li>
            ))}
          </ul>
        </section>
      )}
    </Modal>
  )
}
