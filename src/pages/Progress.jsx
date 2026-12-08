// Progress: lifts, muscles or workouts, one at a time.

import { useMemo, useState } from 'react'
import { isAdult } from '../lib/ai-privacy.js'
import { useApp } from '../store/AppContext.jsx'
import { addDays, labelForKey, shortLabel } from '../lib/date.js'
import { LOGGED_WORKOUT, fmtNum, isAssisted, weekStart } from '../lib/workout.js'
import { findExercise } from '../lib/exercises.js'
import { exerciseTrend, historyTimeline } from '../lib/history-insights.js'
import { recordBook } from '../lib/personal-records.js'
import { tallySessions } from '../lib/milestones.js'
import { goalLadder } from '../lib/goal-ladder.js'
import { matchesExercise } from '../lib/exercise-search.js'
import Icon from '../components/Icon.jsx'
import Modal from '../components/Modal.jsx'
import Select from '../components/Select.jsx'
import { LineChart, Segmented } from '../components/Ink.jsx'
import { LadderSheet, LiftSheet } from '../components/dash/Sheets.jsx'
import MuscleRecovery from '../components/MuscleRecovery.jsx'
import RecordEntry from '../components/RecordEntry.jsx'
import RhythmGrid from '../components/RhythmGrid.jsx'
import WeeklyRecap from '../components/WeeklyRecap.jsx'
import { BalanceSheet } from '../components/baseline/BaselineEntry.jsx'
import WorkoutDetail from '../components/workout/WorkoutDetail.jsx'
import { FirstWorkoutPhoto } from '../components/training/InkTeenPhoto.jsx'
import useStartWorkout from '../components/workout/useStartWorkout.js'
import { hasTrainingTarget } from '../lib/preferences.js'

const PARTS = [
  ['lifts', 'Lifts'],
  ['muscles', 'Muscles'],
  ['workouts', 'Workouts'],
]

export default function Progress({ nav, part, setPart }) {
  const start = useStartWorkout(nav)
  const [detail, setDetail] = useState(null)
  return (
    <div className="animate-fade-in">
      <h1 className="big dash-title">Progress</h1>
      <div className="dash-seg" role="radiogroup" aria-label="Progress">
        {PARTS.map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={part === id} onClick={() => setPart(id)}>
            {label}
          </button>
        ))}
      </div>
      {part === 'lifts' && <Lifts onOpen={setDetail} />}
      {part === 'muscles' && <Muscles nav={nav} />}
      {part === 'workouts' && <Workouts nav={nav} start={start} onOpen={setDetail} />}
      <WorkoutDetail
        workout={detail}
        onClose={() => setDetail(null)}
        onRepeat={(r) => {
          setDetail(null)
          start(r)
        }}
      />
    </div>
  )
}

// One result in as few words as it needs: "155 lb", "12 reps", "45 sec".
function result(r, ex, unit) {
  if (ex?.type === 'time') return [fmtNum(r.sec), 'sec']
  if (ex?.weighted) return [fmtNum(r.weight), isAssisted(ex.id) ? `${unit} help` : unit]
  return [r.reps, 'reps']
}

function Lifts({ onOpen }) {
  const { state, dispatch, today } = useApp()
  const { settings } = state
  const unit = settings.weightUnit
  const [picked, setPicked] = useState(null)
  const [sheet, setSheet] = useState(null) // 'all' | 'add' | 'one' | 'goal' | 'ladder'
  const [query, setQuery] = useState('')
  const defOf = (id) => findExercise(id, state.customExercises)
  // Weighted lifts first, newest first.
  const records = useMemo(
    () =>
      recordBook(state.workouts, state.personalRecords || [], unit, today)
        .map((r) => ({ ...r, ex: findExercise(r.exId, state.customExercises) }))
        .filter((r) => r.ex)
        .sort(
          (a, b) =>
            Number(Boolean(b.ex.weighted)) - Number(Boolean(a.ex.weighted)) ||
            b.history[0].date.localeCompare(a.history[0].date),
        ),
    [state.workouts, state.personalRecords, state.customExercises, unit, today],
  )
  const goal = settings.liftGoal
  const goalDef = goal && defOf(goal.exId)
  const goalTrend = goal ? exerciseTrend(state.workouts, goal.exId, unit, today) : []
  const ladder =
    goal && !isAssisted(goal.exId) && goalTrend.length ? goalLadder(goalTrend, goal.target, unit) : null
  const shown = records.find((r) => r.exId === (picked || goal?.exId)) || records[0]
  const pick = (r) => {
    setPicked(r.exId)
    setSheet(null)
    window.scrollTo({ top: 0 })
  }
  const row = (r) => {
    const [value, word] = result(r.best, r.ex, unit)
    return (
      <button key={r.exId} onClick={() => pick(r)}>
        <span className="truncate">{r.ex.name}</span>
        <em>
          {value} {word}
        </em>
      </button>
    )
  }
  let hero = (
    <div className="dash-panel">
      <p className="big text-[40px] leading-none">No lifts yet</p>
      <p className="mt-3 max-w-[85%] text-[16px] font-semibold leading-snug opacity-80">
        Your best weights land here after your first workout.
      </p>
    </div>
  )
  if (shown) {
    const trend = exerciseTrend(state.workouts, shown.exId, unit, today)
    const alike = trend.every((r) => r.type === trend[0].type && r.weighted === trend[0].weighted)
    const [value, word] = result(shown.best, shown.ex, unit)
    hero = (
      <button
        className="dash-panel on-panel"
        onClick={() => setSheet('one')}
        aria-label={`${shown.ex.name}, ${value} ${word}`}
      >
        <span className="block text-[18px] font-bold">{shown.ex.name}</span>
        <span className="big mb-3 mt-2.5 block text-[64px] leading-none">
          {value}
          <small>{word}</small>
        </span>
        {trend.length > 1 && alike && (
          <LineChart
            values={trend.map((r) => (r.assisted ? -r.value : r.value))}
            height={96}
            fill={false}
            dotless
            minSpan={Math.max(...trend.map((r) => Math.abs(r.value))) * 0.25}
          />
        )}
      </button>
    )
  }
  return (
    <>
      {hero}
      <div className="dash-rows">
        {records
          .filter((r) => r !== shown)
          .slice(0, 4)
          .map(row)}
        {records.length > 5 && <button onClick={() => setSheet('all')}>All lifts</button>}
        <button onClick={() => setSheet(ladder ? 'ladder' : 'goal')}>
          <span>Goal</span>
          <em>{goal ? `${goalDef?.name || 'Lift'}, ${fmtNum(goal.target)} ${unit}` : 'Set one'}</em>
        </button>
        <button className="is-link" onClick={() => setSheet('add')}>
          Add a best
        </button>
      </div>

      <Modal open={sheet === 'all'} onClose={() => setSheet(null)} title="All lifts">
        <input
          type="search"
          className="input mt-2"
          aria-label="Find a lift"
          placeholder="Find a lift"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="dash-rows !bg-surface2">
          {records.filter((r) => matchesExercise(r.ex, query)).map(row)}
        </div>
      </Modal>
      <Modal
        open={sheet === 'one' && Boolean(shown)}
        onClose={() => setSheet(null)}
        title={shown?.ex.name || ''}
      >
        <div className="dash-rows mb-2 !bg-surface2">
          {shown?.history.slice(0, 20).map((h) => {
            const [value, word] = result(h, shown.ex, unit)
            const workout = h.manual ? null : state.workouts.find((w) => h.id.startsWith(`${w.id}:`))
            const text = (
              <>
                <span>{shortLabel(h.date)}</span>
                <em>
                  {value} {word}
                  {shown.ex.weighted && shown.ex.type !== 'time' ? ` × ${h.reps}` : ''}
                </em>
              </>
            )
            return workout ? (
              <button
                key={h.id}
                onClick={() => {
                  setSheet(null)
                  onOpen(workout)
                }}
              >
                {text}
              </button>
            ) : (
              <div key={h.id}>
                {text}
                <button
                  className="icon-btn"
                  aria-label={`Delete ${shown.ex.name} from ${shortLabel(h.date)}`}
                  onClick={() => dispatch({ type: 'DELETE_PERSONAL_RECORD', id: h.id })}
                >
                  <Icon name="trash" size={17} />
                </button>
              </div>
            )
          })}
        </div>
      </Modal>
      {sheet === 'add' && <RecordEntry onClose={() => setSheet(null)} />}
      {sheet === 'goal' && (
        <LiftSheet
          onClose={() => setSheet(null)}
          goal={goal || { exId: 'bench-press', target: 0 }}
          unit={unit}
          onSave={(liftGoal) => dispatch({ type: 'UPDATE_SETTINGS', patch: { liftGoal } })}
        />
      )}
      {sheet === 'ladder' && ladder && (
        <LadderSheet
          onClose={() => setSheet(null)}
          onChange={() => setSheet('goal')}
          name={goalDef?.name || 'Lift'}
          target={goal.target}
          unit={unit}
          ladder={ladder}
        />
      )}
    </>
  )
}

function Muscles({ nav }) {
  const { state, today } = useApp()
  const [comparing, setComparing] = useState(false)
  return (
    <>
      <MuscleRecovery state={state} today={today} />
      <div className="dash-rows">
        <button onClick={() => setComparing(true)}>
          Compare my strength
          <Icon name="chevronRight" size={18} className="ml-auto text-faint" />
        </button>
      </div>
      {comparing && <BalanceSheet nav={nav} onClose={() => setComparing(false)} />}
    </>
  )
}

const TYPES = [
  ['all', 'Everything'],
  ['training', 'Workouts'],
  ['warmup', 'Warm-ups'],
  ['focus', 'Quick ones'],
  ['movement', 'Easy movement'],
  ['activity', 'Events'],
  ['photo', 'Photos'],
]

function Workouts({ nav, start, onOpen }) {
  const { state, today } = useApp()
  const [sheet, setSheet] = useState(null) // 'all' | 'week'
  const [event, setEvent] = useState(null)
  const sessions = tallySessions(state.workouts, today)
  const trained = new Set(sessions.map((w) => w.date))
  const from = addDays(weekStart(today), -28)
  const days = Array.from({ length: 35 }, (_, i) => addDays(from, i))
  const rows = useMemo(
    () => historyTimeline(state, today, { days: 0, filter: 'all', query: '' }).rows,
    [state, today],
  )
  const open = (r) => {
    if (r.type === 'photo') nav.openCheckins(r.id)
    else if (r.type === 'activity') setEvent(r.data)
    else onOpen(r.data)
  }
  return (
    <>
      <button
        className="dash-box flex w-full items-center justify-between text-left"
        onClick={() => setSheet('week')}
      >
        <span className="big text-[64px] leading-none" aria-label={`${sessions.length} workouts`}>
          {sessions.length}
          <small>{sessions.length === 1 ? 'workout' : 'workouts'}</small>
        </span>
        <span className="five-weeks" aria-hidden="true">
          {days.map((d) => (
            <i key={d} className={trained.has(d) ? 'is-done' : d > today ? 'is-future' : ''} />
          ))}
        </span>
      </button>
      <div className="dash-rows">
        {rows.slice(0, 5).map((r) => (
          <TimelineRow key={`${r.type}-${r.id}`} row={r} today={today} onClick={() => open(r)} />
        ))}
        {rows.length > 5 && <button onClick={() => setSheet('all')}>See all</button>}
        <button className="is-link" onClick={() => start({ id: 'quick', name: LOGGED_WORKOUT, items: [] })}>
          Log a workout
        </button>
      </div>
      <FirstWorkoutPhoto photo={state.settings.training.firstWorkoutPhoto} today={today} />
      {sheet === 'all' && <AllWorkouts onClose={() => setSheet(null)} onOpen={open} />}
      <WeeklyRecap
        open={sheet === 'week'}
        onClose={() => setSheet(null)}
        state={state}
        today={today}
      >
        <RhythmGrid
          workouts={state.workouts}
          today={today}
          goal={hasTrainingTarget(state.settings) ? state.settings.workout.weeklyGoal : null}
        />
      </WeeklyRecap>
      <Modal open={Boolean(event)} onClose={() => setEvent(null)} title={event?.title || 'Event'}>
        {event && (
          <>
            <p className="mt-2 text-[17px] font-semibold">
              {labelForKey(event.date)}, {event.minutes} min
            </p>
            <button
              className="btn-secondary mb-2 mt-5 w-full"
              onClick={() => {
                setEvent(null)
                nav.openEvents()
              }}
            >
              Your events
            </button>
          </>
        )}
      </Modal>
    </>
  )
}

function TimelineRow({ row, today, onClick }) {
  return (
    <button onClick={onClick}>
      <span className="truncate">{row.title}</span>
      <em>{row.date > addDays(today, -6) ? labelForKey(row.date).split(',')[0] : shortLabel(row.date)}</em>
    </button>
  )
}

function AllWorkouts({ onClose, onOpen }) {
  const { state, today } = useApp()
  const [filter, setFilter] = useState('all')
  const [days, setDays] = useState(0)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(30)
  const rows = useMemo(
    () => historyTimeline(state, today, { days, filter, query }).rows,
    [state, today, days, filter, query],
  )
  const types = TYPES.filter(([id]) => id !== 'photo' || (isAdult(state.settings.training) && !state.settings.display.metricLight))
  return (
    <Modal open onClose={onClose} title="All workouts">
      <input
        type="search"
        className="input mt-2"
        aria-label="Search"
        placeholder="Search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <Segmented
        className="mt-3"
        label="How far back"
        value={days}
        onChange={setDays}
        options={[
          [7, 'Week'],
          [30, 'Month'],
          [0, 'All'],
        ]}
      />
      <Select label="Show" value={filter} onChange={setFilter} options={types} className="mt-3" />
      {rows.length ? (
        <div className="dash-rows mb-2 !bg-surface2">
          {rows.slice(0, limit).map((r) => (
            <TimelineRow
              key={`${r.type}-${r.id}`}
              row={r}
              today={today}
              onClick={() => {
                onClose()
                onOpen(r)
              }}
            />
          ))}
          {rows.length > limit && (
            <button className="is-link" onClick={() => setLimit((n) => n + 30)}>
              Show more
            </button>
          )}
        </div>
      ) : (
        <p className="py-8 text-center text-[17px] font-semibold text-muted">Nothing here</p>
      )}
    </Modal>
  )
}
