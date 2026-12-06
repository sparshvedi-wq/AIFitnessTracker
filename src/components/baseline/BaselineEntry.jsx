// Ways into the starting point: the Home card for someone new, the sheet for
// typing numbers already known, and the balance section on the You tab.
import { useMemo, useState } from 'react'
import { useApp } from '../../store/AppContext.jsx'
import Modal from '../Modal.jsx'
import StrengthBalance from './StrengthBalance.jsx'
import { findExercise } from '../../lib/exercises.js'
import { metaOf } from '../../lib/catalog/index.js'
import { profileOf } from '../../lib/planner.js'
import { strengthBalance } from '../../lib/strength/index.js'
import { baselineAnchors, baselineMoves, buildBaselineSession } from '../../lib/baseline.js'

/** Starts the session (asking first if another workout is in progress). */
export function useStartBaseline(nav) {
  const { state, dispatch, today, toast } = useApp()
  return () => {
    const begin = () => {
      const session = buildBaselineSession(state, { today, now: Date.now() })
      if (!session) {
        toast('No exercises fit this place', 'info')
        return
      }
      dispatch({ type: 'SET_ACTIVE_WORKOUT', session })
      nav.openPlayer()
    }
    if (state.activeWorkout) nav.confirmWorkoutChange(begin)
    else begin()
  }
}

const setBaseline = (state, dispatch, status) =>
  dispatch({
    type: 'UPDATE_SETTINGS',
    patch: { training: { ...state.settings.training, baseline: { status, at: Date.now() } } },
  })

function balanceArgs(state, today) {
  const p = profileOf(state)
  return {
    workouts: state.workouts,
    learning: state.learning,
    metrics: state.metrics,
    customExercises: state.customExercises,
    unit: state.settings.weightUnit,
    today,
    now: Date.now(),
    experience: p.experience,
  }
}

/**
 * "I know my numbers": a weight and reps for each movement, with about two
 * left. Blank rows are estimated from the rest. Saved as starting numbers
 * for the strength model, not as a workout.
 */
export function BaselineNumbers({ onClose }) {
  const { state, dispatch, today } = useApp()
  const unit = state.settings.weightUnit
  const moves = useMemo(
    () => baselineMoves(state, { today }).moves.filter((m) => findExercise(m.exId)?.type === 'reps'),
    // The list is fixed while the sheet is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const [values, setValues] = useState({})
  const [saved, setSaved] = useState(false)
  const entries = moves.map((m) => {
    const def = findExercise(m.exId)
    const v = values[m.exId] || {}
    return {
      exId: m.exId,
      weight: def.weighted ? v.weight : undefined,
      reps: v.reps ?? (def.weighted && v.weight ? '10' : ''),
    }
  })
  const events = baselineAnchors(entries, { unit })
  const set = (exId, patch) => setValues((all) => ({ ...all, [exId]: { ...all[exId], ...patch } }))
  if (saved)
    return (
      <Modal
        open
        onClose={onClose}
        title="Your strength"
        footer={
          <button className="btn-primary min-h-12 w-full" onClick={onClose}>
            Done
          </button>
        }
      >
        <StrengthBalance balance={strengthBalance(balanceArgs(state, today))} className="mt-3 pb-2" />
      </Modal>
    )
  return (
    <Modal
      open
      onClose={onClose}
      title="Your lifts"
      subtitle="Only the ones you know"
      footer={
        <button
          className="btn-primary min-h-12 w-full"
          disabled={!events.length}
          onClick={() => {
            for (const event of events) dispatch({ type: 'LEARNING_EVENT', event })
            setBaseline(state, dispatch, 'typed')
            setSaved(true)
          }}
        >
          Save
        </button>
      }
    >
      <ul className="mt-2 divide-y divide-line">
        {moves.map((m) => {
          const def = findExercise(m.exId)
          const load = metaOf(m.exId)?.load
          const v = values[m.exId] || {}
          return (
            <li key={m.exId} className="py-3">
              <p className="text-[15px] font-semibold">{def.name}</p>
              <div className="mt-2 flex items-center gap-2">
                {def.weighted && (
                  <label className="flex min-w-0 flex-1 items-center gap-2">
                    <input
                      className="input num min-h-12 min-w-0 flex-1 text-center text-[18px]"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      aria-label={`${def.name}: ${load === 'assist' ? 'assistance' : 'weight'} in ${unit}`}
                      value={v.weight ?? ''}
                      onChange={(e) => set(m.exId, { weight: e.target.value })}
                    />
                    <span className="shrink-0 text-[13px] text-muted">
                      {unit}
                      {load === 'hand' ? ' each' : load === 'assist' ? ' assist.' : ''}
                    </span>
                  </label>
                )}
                <label
                  className={`flex items-center gap-2 ${def.weighted ? 'w-[112px] shrink-0' : 'flex-1'}`}
                >
                  {def.weighted && <span className="text-[15px] text-muted">×</span>}
                  <input
                    className="input num min-h-12 min-w-0 flex-1 text-center text-[18px] placeholder:text-faint"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label={`${def.name}: reps`}
                    placeholder={def.weighted ? '10' : ''}
                    value={v.reps ?? ''}
                    onChange={(e) => set(m.exId, { reps: e.target.value.replace(/[^0-9]/g, '').slice(0, 3) })}
                  />
                  <span className="shrink-0 text-[13px] text-muted">reps</span>
                </label>
              </div>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}

/** Progress: how the areas compare, and ways to (re)do the starting point. */
export function BalanceSheet({ nav, onClose }) {
  const { state, today } = useApp()
  const start = useStartBaseline(nav)
  const [typing, setTyping] = useState(false)
  const balance = useMemo(
    () => strengthBalance(balanceArgs(state, today)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      state.workouts,
      state.learning,
      state.metrics,
      state.settings.weightUnit,
      state.settings.training.experience,
      today,
    ],
  )
  const status = state.settings.training.baseline?.status
  const measured = (balance?.measured || 0) >= 2
  return (
    <Modal open onClose={onClose} title="Your strength">
      {measured ? (
        <StrengthBalance balance={balance} className="mt-3" />
      ) : (
        <p className="mt-3 text-[17px] font-semibold">Do a strength check, or type in your lifts.</p>
      )}
      <div className="mb-2 mt-6 grid grid-cols-2 gap-2">
        <button
          className="btn-secondary"
          onClick={() => {
            onClose()
            start()
          }}
          disabled={Boolean(state.activeWorkout)}
        >
          {status === 'done' ? 'Check again' : 'Start check'}
        </button>
        <button className="btn-secondary" onClick={() => setTyping(true)}>
          Type lifts
        </button>
      </div>
      {typing && <BaselineNumbers onClose={() => setTyping(false)} />}
    </Modal>
  )
}
