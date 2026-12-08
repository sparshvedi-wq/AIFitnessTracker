// Train: say how long you have, start, or pick something else.

import { useMemo, useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { ROUTINE_TAGS, TEMPLATES, findExercise } from '../lib/exercises.js'
import { LOGGED_WORKOUT, estimateMinutes, fmtNum } from '../lib/workout.js'
import Icon from '../components/Icon.jsx'
import Modal from '../components/Modal.jsx'
import RoutineEditor from '../components/workout/RoutineEditor.jsx'
import useStartWorkout from '../components/workout/useStartWorkout.js'
import { profileOf, readinessOf, todayChoice } from '../lib/planner.js'
import { dailyPlanFor } from '../lib/plan-cache.js'
import usePlanningTime, { lastRecordedAt } from '../components/training/usePlanningTime.js'
import { sportScheduleContext } from '../lib/sport-schedule.js'
import EventShortcut from '../components/training/EventShortcut.jsx'
import ExercisePicker from '../components/workout/ExercisePicker.jsx'
import FormSheet from '../components/workout/FormSheet.jsx'
import { shortSessionRequest } from '../lib/flexible-training.js'

// Routines saved before tags existed get one from their exercises.
function tagOf(routine, custom) {
  if (routine.tag) return routine.tag
  const muscles = routine.items.map((i) => findExercise(i.exId, custom)?.muscle)
  const has = (...m) => muscles.some((x) => m.includes(x))
  if (has('Cardio', 'Mobility') && !has('Chest', 'Back', 'Legs')) return 'Conditioning'
  if (has('Legs', 'Glutes') && !has('Chest', 'Back', 'Shoulders')) return 'Legs'
  if (has('Chest', 'Triceps') && !has('Back', 'Biceps', 'Legs')) return 'Push'
  if (has('Back', 'Biceps') && !has('Chest', 'Legs')) return 'Pull'
  if (!has('Legs', 'Glutes')) return 'Upper'
  return 'Full body'
}

export default function Train({ nav }) {
  const { state, today } = useApp()
  const now = usePlanningTime(lastRecordedAt(state.workouts))
  const schedule = sportScheduleContext(state.settings.training, { today, now })
  const { routines } = state
  const start = useStartWorkout(nav)
  const [preview, setPreview] = useState(null)
  const [editing, setEditing] = useState(undefined) // undefined closed, null new, object edit
  const [browsing, setBrowsing] = useState(false)
  const [catalog, setCatalog] = useState(false)
  const [guide, setGuide] = useState(null)

  // Not rebuilt on every logged set while a workout runs (it isn't shown then).
  const planning = state.activeWorkout ? null : state
  const next = useMemo(
    () => (planning ? dailyPlanFor(planning, { today, now, ...todayChoice(planning, today) }) : null),
    [planning, today, now],
  )
  const warmSport =
    schedule.next?.sport || state.settings.training.lastSport || state.settings.training.sports[0]
  const guideWorkout = guide
    ? {
        id: `exercise-${guide.exId}`,
        name: guide.name,
        items: [
          { exId: guide.exId, sets: 3, ...(guide.type === 'time' ? { sec: 30 } : { reps: 10 }), restSec: 60 },
        ],
      }
    : null
  return (
    <div className="animate-fade-in">
      {/* While a workout runs, the mini bar above the tabs is its one live entry. */}
      {next ? (
        <TimeFirst state={state} today={today} plan={next} onStart={() => start(next)} />
      ) : (
        <h1 className="big dash-title">Train</h1>
      )}
      <div className="train-tiles">
        {[
          ['zap', 'Warm-up', () => start({ kind: 'sport', sport: warmSport, items: [] })],
          ['clock', 'Quick one', () => start(shortSessionRequest())],
          ['plus', 'Log a workout', () => start({ id: 'quick', name: LOGGED_WORKOUT, items: [] })],
          ['search', 'Exercises', () => setCatalog(true)],
        ].map(([icon, label, onClick]) => (
          <button key={label} onClick={onClick}>
            <Icon name={icon} size={28} strokeWidth={2.1} />
            {label}
          </button>
        ))}
      </div>
      <EventShortcut state={state} today={today} now={now} nav={nav} />
      <div className="dash-rows">
        {routines.map((r) => (
          <button key={r.id} onClick={() => setPreview(r)}>
            <span className="truncate">{r.name}</span>
            <em>{estimateMinutes(r)} min</em>
          </button>
        ))}
        <button onClick={() => setBrowsing(true)}>Ready-made workouts</button>
        <button className="is-link" onClick={() => setEditing(null)}>
          New routine
        </button>
      </div>

      {browsing && (
        <Starters
          onClose={() => setBrowsing(false)}
          onOpen={(r) => {
            setBrowsing(false)
            setPreview(r)
          }}
        />
      )}
      <RoutinePreview
        routine={preview}
        onClose={() => setPreview(null)}
        onStart={() => {
          const r = preview
          setPreview(null)
          start(r)
        }}
        onEdit={() => {
          setEditing(preview)
          setPreview(null)
        }}
      />
      <RoutineEditor open={editing !== undefined} routine={editing} onClose={() => setEditing(undefined)} />
      <ExercisePicker
        open={catalog}
        browse
        onClose={() => setCatalog(false)}
        onPick={(e) => setGuide({ ...e, exId: e.id })}
      />
      <FormSheet
        open={Boolean(guide)}
        exercise={guide}
        onClose={() => setGuide(null)}
        closeLabel="Back to Train"
        onStart={() => {
          setGuide(null)
          start(guideWorkout)
        }}
      />
    </div>
  )
}

const LENGTHS = [15, 20, 30, 45, 60]

// Time first: say how long you have and today's workout is rebuilt to fit.
// The choice is for today only, the same one Home's "Change today" makes.
function TimeFirst({ state, today, plan, onStart }) {
  const { dispatch } = useApp()
  const profile = profileOf(state)
  const usual = profile.flexibleTime ? null : profile.minutes
  const chosen = todayChoice(state, today).minutes || usual
  // A length from their setup or from Home always has a button.
  const lengths = [...new Set([...LENGTHS, usual, chosen].filter(Boolean))].sort((a, b) => a - b)
  const pick = (minutes) =>
    dispatch({
      type: 'SET_READINESS',
      readiness: { ...readinessOf(state, today), todayMinutes: minutes, date: today },
    })
  return (
    <section aria-labelledby="time-first-title">
      <h1 id="time-first-title" className="big dash-title">
        How long today?
      </h1>
      <div className="time-row" role="radiogroup" aria-labelledby="time-first-title">
        {lengths.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={chosen === m}
            aria-label={`${m} minutes`}
            className="big"
            onClick={() => pick(m)}
          >
            {m}
          </button>
        ))}
      </div>
      <button className="dash-go btn-primary" onClick={onStart}>
        Start {plan.name.toLowerCase()}
      </button>
    </section>
  )
}

function Starters({ onClose, onOpen }) {
  const { state } = useApp()
  const [tag, setTag] = useState('All')
  const all = TEMPLATES.filter((t) => !state.routines.some((r) => r.id === t.id || r.name === t.name)).map(
    (r) => ({ ...r, tag: tagOf(r, state.customExercises) }),
  )
  const tags = ['All', ...ROUTINE_TAGS.filter((t) => all.some((r) => r.tag === t))]
  return (
    <Modal open onClose={onClose} title="Ready-made workouts">
      <div className="mt-3 flex flex-wrap gap-2">
        {tags.map((t) => (
          <button
            key={t}
            aria-pressed={tag === t}
            onClick={() => setTag(t)}
            className={`chip ${tag === t ? 'chip-active' : ''}`}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="dash-rows !bg-surface2">
        {all
          .filter((r) => tag === 'All' || r.tag === tag)
          .map((r) => (
            <button key={r.id} onClick={() => onOpen(r)}>
              <span className="truncate">{r.name}</span>
              <em>{estimateMinutes(r)} min</em>
            </button>
          ))}
      </div>
    </Modal>
  )
}

function RoutinePreview({ routine, onClose, onStart, onEdit }) {
  const { state } = useApp()
  if (!routine) return null
  const isMine = state.routines.some((r) => r.id === routine.id)
  const unit = state.settings.weightUnit
  return (
    <Modal
      open
      onClose={onClose}
      title={routine.name}
      subtitle={`${estimateMinutes(routine)} min`}
      footer={
        <div className="flex gap-2">
          <button onClick={onEdit} className="btn-secondary h-[50px] flex-1">
            <Icon name="edit" size={16} />
            {isMine ? 'Edit' : 'Customize'}
          </button>
          <button onClick={onStart} className="btn-primary h-[50px] flex-[2]">
            Start
          </button>
        </div>
      }
    >
      <ol className="mt-2">
        {routine.items.map((item, i) => {
          const def = findExercise(item.exId, state.customExercises)
          if (!def) return null
          return (
            <li key={i} className={`flex items-center gap-3.5 py-3 ${i ? 'border-t border-line' : ''}`}>
              <span className="dot num h-[30px] w-[30px] bg-surface2 text-[15px]">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{def.name}</span>
                <span className="block text-[13px] text-muted">
                  {item.sets} × {def.type === 'time' ? `${item.sec}s` : `${item.reps} reps`}
                  {item.weight ? ` · ${fmtNum(item.weight)} ${unit}` : ''}
                </span>
              </span>
            </li>
          )
        })}
      </ol>
    </Modal>
  )
}
