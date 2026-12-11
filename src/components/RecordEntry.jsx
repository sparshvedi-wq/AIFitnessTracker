import { useMemo, useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { EXERCISES, findExercise } from '../lib/exercises.js'
import { validPersonalRecord } from '../lib/personal-records.js'
import { isAssisted } from '../lib/workout.js'
import { uid } from '../lib/id.js'
import { readDecimal } from '../lib/decimal.js'
import Modal from './Modal.jsx'
import Icon from './Icon.jsx'
import { metaOf } from '../lib/catalog/index.js'
import { matchesExercise } from '../lib/exercise-search.js'

/** Type in bests from before Tally, or done outside it. */
export default function RecordEntry({ onClose }) {
  const { state, dispatch, toast, today } = useApp()
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState([])
  const [date, setDate] = useState(today)
  const unit = state.settings.weightUnit
  const exercises = useMemo(
    () =>
      [...EXERCISES, ...state.customExercises].filter(
        (e, i, all) => all.findIndex((a) => a.id === e.id) === i,
      ),
    [state.customExercises],
  )
  const common = ['bench-press', 'back-squat', 'deadlift', 'ohp', 'pull-up', 'db-bench', 'goblet-squat']
  const rank = (ex) => (common.includes(ex.id) ? common.indexOf(ex.id) : ex.weighted ? 10 : 20)
  const results = exercises
    .filter((ex) => matchesExercise(ex, query))
    .sort((a, b) => (query.trim() ? 0 : rank(a) - rank(b)) || a.name.localeCompare(b.name))
  const update = (id, patch) =>
    setRows((current) => current.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const add = (exId) => {
    const ex = findExercise(exId, state.customExercises)
    setRows((current) => [
      ...current,
      { id: uid(), exId, weight: '', reps: ex?.weighted && ex.type !== 'time' ? '1' : '', sec: '' },
    ])
    setQuery('')
  }
  const payload = rows.map((r) => ({
    id: r.id,
    exId: r.exId,
    date,
    unit,
    // A text field, so a decimal comma ("62,5") reaches here intact.
    weight: r.weight === '' ? 0 : readDecimal(r.weight),
    reps: Number(r.reps),
    sec: Number(r.sec),
  }))
  const ready =
    rows.length > 0 &&
    date <= today &&
    payload.every((r) => {
      const ex = findExercise(r.exId, state.customExercises)
      return (
        validPersonalRecord(r) &&
        (ex?.type === 'time' ? r.sec > 0 : r.reps > 0) &&
        (!ex?.weighted ||
          r.weight > 0 ||
          (isAssisted(r.exId) && rows.find((row) => row.id === r.id)?.weight !== ''))
      )
    })
  return (
    <Modal
      open
      title="Add a best"
      onClose={onClose}
      footer={
        <button
          className="btn-primary w-full"
          disabled={!ready}
          onClick={() => {
            dispatch({ type: 'SAVE_PERSONAL_RECORDS', records: payload })
            toast('Saved')
            onClose()
          }}
        >
          Save
        </button>
      }
    >
      {rows.length > 0 && (
        <>
          <label className="field-label mt-3" htmlFor="pr-date">
            Date
          </label>
          <input
            id="pr-date"
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            className="input"
          />
          <div className="my-4 space-y-3">
            {rows.map((row) => {
              const ex = findExercise(row.exId, state.customExercises)
              const timed = ex?.type === 'time'
              return (
                <div key={row.id} className="record-entry">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15px] font-semibold">{ex?.name}</h3>
                    <button
                      className="icon-btn h-11 w-11 shrink-0"
                      aria-label={`Remove ${ex?.name} entry`}
                      onClick={() => setRows((all) => all.filter((r) => r.id !== row.id))}
                    >
                      <Icon name="x" size={16} />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {ex?.weighted && (
                      <label className="record-field">
                        <span>
                          {isAssisted(row.exId) ? 'Assistance' : 'Weight'} ({unit}
                          {metaOf(row.exId)?.load === 'hand' ? '/hand' : ''})
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="—"
                          value={row.weight}
                          onChange={(e) => update(row.id, { weight: e.target.value })}
                        />
                      </label>
                    )}
                    <label className={`record-field ${!ex?.weighted ? 'col-span-2' : ''}`}>
                      <span>{timed ? 'Seconds' : 'Reps'}</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max={timed ? '86400' : '1000'}
                        step="1"
                        placeholder="—"
                        value={timed ? row.sec : row.reps}
                        onChange={(e) => update(row.id, { [timed ? 'sec' : 'reps']: e.target.value })}
                      />
                    </label>
                  </div>
                  <button className="text-link mt-2 min-h-11 !text-[13px]" onClick={() => add(row.exId)}>
                    <Icon name="plus" size={14} /> Another set
                  </button>
                </div>
              )
            })}
          </div>
        </>
      )}
      <label className="record-search mt-3">
        <Icon name="search" size={18} />
        <input
          type="search"
          placeholder={rows.length ? 'Add another' : 'Find an exercise'}
          aria-label="Find an exercise"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="mt-2 max-h-[32vh] overflow-y-auto" aria-label="Exercise search results">
        {results.map((ex) => (
          <button key={ex.id} className="record-result" onClick={() => add(ex.id)}>
            <span>
              <span className="block text-[15px] font-semibold">{ex.name}</span>
              <span className="text-[12px] text-muted">{ex.muscle}</span>
            </span>
            <Icon name="plus" size={18} className="text-accent" />
          </button>
        ))}
        {!results.length && <p className="py-5 text-[14px] text-muted">No match</p>}
      </div>
    </Modal>
  )
}
