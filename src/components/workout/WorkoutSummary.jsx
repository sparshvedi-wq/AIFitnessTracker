// Review the actual work and optional feedback, then save.

import { routineFromWorkout } from '../../lib/workout-history.js'
import { count } from '../../lib/presentation.js'
import { useMemo, useState } from 'react'
import { useApp } from '../../store/AppContext.jsx'
import {
  describeBest,
  findRecords,
  fmtNum,
  setCounts,
  toWorkoutRecord,
  totals,
} from '../../lib/workout.js'
import Icon from '../Icon.jsx'
import ConfirmDialog from '../ConfirmDialog.jsx'
import { isNativeApp, nativeRequest } from '../../lib/native.js'
import useFreshTapGuard from '../useFreshTapGuard.js'

// Keep historical effort values; labels do not change saved intensity.
export const EFFORT = [
  { value: 1, label: 'Easy', d: 'M2 7 H18' },
  { value: 2, label: 'Okay', d: 'M2 9 C 7 4, 13 4, 18 9' },
  { value: 3, label: 'Hard', d: 'M2 11 L7 5 L11 9 L18 3' },
  { value: 4, label: 'Very hard', d: 'M2 12 L5 3 L8 11 L11 2 L14 11 L18 3' },
  { value: 5, label: 'Very hard', hidden: true },
]

export default function WorkoutSummary({ session, onKeepGoing, onClose, onSaved, onAddExercise }) {
  const { state, dispatch, toast, today } = useApp()
  const [effort, setEffort] = useState(session.summaryDraft?.effort ?? null)
  const [note, setNote] = useState(session.summaryDraft?.note || '')
  const [finishReason, setFinishReason] = useState(session.summaryDraft?.finishReason || 'other')
  const [saveRoutine, setSaveRoutine] = useState(Boolean(session.summaryDraft?.saveRoutine))
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [logDate, setLogDate] = useState(session.summaryDraft?.logDate || session.logDate || today)
  // Save sits near the player's last button; a double tap must not skip the review.
  const guard = useFreshTapGuard()
  const keepDraft = (patch) =>
    dispatch({
      type: 'SET_ACTIVE_WORKOUT',
      session: { ...session, summaryDraft: { ...session.summaryDraft, ...patch } },
    })

  const { done } = setCounts(session)
  const t = useMemo(() => totals(session.exercises), [session.exercises])
  const records = useMemo(
    () =>
      findRecords(
        session,
        state.workouts.filter((w) => w.date <= logDate),
      ),
    [session, state.workouts, logDate],
  )
  const remaining = session.exercises.reduce(
    (sum, e) => sum + e.sets.filter((s) => s.status === 'todo').length,
    0,
  )
  const isSaved = state.routines.some((r) => r.id === session.routineId)
  const worked = session.exercises.filter((e) => e.sets.some((s) => s.status === 'done'))

  function save() {
    if (!logDate || logDate > today) return
    const record = toWorkoutRecord(
      { ...session, finishReason, ...(session.kind === 'manual' ? { logDate } : {}) },
      state.workouts,
      { now: Date.now(), effort, note },
    )
    if (saveRoutine && !isSaved) {
      const id = `r-${session.id}`
      dispatch({
        type: 'SAVE_ROUTINE',
        routine: {
          id,
          name: session.name,
          circuit: session.circuit,
          items: routineFromWorkout(record).items,
        },
      })
      record.routineId = id
    }
    dispatch({ type: 'FINISH_WORKOUT', workout: record })
    // The saved sheet confirms it, including any new bests; no extra toast.
    onSaved?.({ ...record, newBests: records.length })
  }

  async function share() {
    const text = `${session.name} on Tally: ${count(worked.length, 'exercise')}, ${count(done, 'set')}${t.volume ? `, ${fmtNum(t.volume)} ${session.unit} moved` : ''}.`
    try {
      if (isNativeApp()) await nativeRequest('share.text', { text }, 300_000)
      else if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        toast('Copied to clipboard')
      }
    } catch {
      // Share sheet closed
    }
  }

  if (done === 0) {
    return (
      <div className="flex min-h-[80vh] flex-col items-center justify-center text-center">
        <h2 className="big text-[32px]">Nothing logged yet</h2>
        {remaining > 0 && (
          <button onClick={onKeepGoing} className="btn-primary mt-6 h-[52px] w-full max-w-xs">
            Back to workout
          </button>
        )}
        <button onClick={() => setConfirmDiscard(true)} className="btn-danger-ghost mt-2">
          Discard
        </button>
        <DiscardConfirm open={confirmDiscard} onClose={() => setConfirmDiscard(false)} />
      </div>
    )
  }

  return (
    <div>
      <div className="flex justify-end">
        <button onClick={onClose} className="icon-btn" aria-label="Close summary">
          <Icon name="x" size={16} strokeWidth={2.4} />
        </button>
      </div>
      <h1 className="big dash-title">{session.kind === 'manual' ? 'Your workout' : 'Nice work.'}</h1>
      <div className="mt-5 rounded-hero bg-surface px-5 py-1">
        {worked.map((e, i) => {
          const best = records.some((r) => r.exId === e.exId)
          return (
            <div
              key={e.key}
              className={`flex min-h-[56px] items-center gap-3 py-3 ${i ? 'border-t border-line' : ''}`}
            >
              <span className="min-w-0 flex-1 text-[17px] font-bold leading-tight">{e.name}</span>
              <span className={`shrink-0 font-semibold ${best ? 'text-accent' : 'text-muted'}`}>
                {best
                  ? 'New best'
                  : describeBest({ ...e, sets: e.sets.filter((s) => s.status === 'done') }, session.unit)}
              </span>
            </div>
          )
        })}
      </div>

      <h2 className="big mt-7 text-[24px]">How did it feel?</h2>
      <div className="mt-2.5 grid grid-cols-4 gap-2">
        {EFFORT.filter((o) => !o.hidden).map((o) => {
          const on = effort === o.value
          return (
            <button
              key={o.value}
              aria-pressed={on}
              onClick={() => {
                setEffort(on ? null : o.value)
                keepDraft({ effort: on ? null : o.value })
              }}
              className={`flex h-16 flex-col items-center justify-center gap-1 rounded-[18px] ${on ? 'bg-ink text-on-paper' : 'bg-surface text-ink2'}`}
            >
              <span className="flex h-4 items-end gap-0.5" aria-hidden="true">
                {[1, 2, 3, 4].map((n) => (
                  <span
                    key={n}
                    className={`w-1 rounded-sm ${n <= o.value ? 'bg-current' : 'bg-current opacity-20'}`}
                    style={{ height: `${4 + n * 3}px` }}
                  />
                ))}
              </span>
              <span className="text-[12px] font-semibold">{o.label}</span>
            </button>
          )
        })}
      </div>

      <textarea
        value={note}
        onChange={(e) => {
          setNote(e.target.value)
          keepDraft({ note: e.target.value })
        }}
        rows={2}
        aria-label="Workout notes"
        placeholder="Note"
        className="input mt-3 resize-none"
      />
      {session.kind === 'manual' && (
        <label className="mt-4 block text-[14px]">
          Date
          <input
            aria-label="Workout date"
            type="date"
            max={today}
            value={logDate}
            onInput={(e) => {
              setLogDate(e.target.value)
              keepDraft({ logDate: e.target.value })
            }}
            className="input mt-2"
          />
        </label>
      )}
      {session.kind !== 'manual' &&
        session.exercises.some((e) => e.sets.some((s) => s.status !== 'done')) && (
          <div className="mt-4 text-[14px]">
            <h2 className="big text-[24px]">Why did you stop?</h2>
            <span
              className="mt-2 flex flex-wrap gap-2"
              role="radiogroup"
              aria-label="Reason for finishing early"
            >
              {[
                ['other', 'Just done'],
                ['time', 'No time'],
                ['unwell', 'Unwell'],
                ['soreness', 'Too sore'],
                ['pain', 'Pain'],
                ['dislike', 'Didn’t like it'],
              ].map(([value, text]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={finishReason === value}
                  className={`chip ${finishReason === value ? 'chip-active' : 'bg-surface2'}`}
                  onClick={() => {
                    setFinishReason(value)
                    keepDraft({ finishReason: value })
                  }}
                >
                  {text}
                </button>
              ))}
            </span>
          </div>
        )}

      {!isSaved && !String(session.routineId || '').startsWith('tpl-') && (
        <label className="mt-3 flex items-center gap-3 rounded-tuck bg-surface px-4 py-3.5">
          <input
            type="checkbox"
            checked={saveRoutine}
            onChange={(e) => {
              setSaveRoutine(e.target.checked)
              keepDraft({ saveRoutine: e.target.checked })
            }}
            className="h-5 w-5 accent-[rgb(var(--accent))]"
          />
          <span className="text-[15px]">Save as a routine</span>
        </label>
      )}

      <div className="sticky bottom-0 z-10 mt-7 flex gap-2.5 border-t border-line bg-bg py-3">
        <button
          onClick={share}
          className="btn-secondary min-h-[54px] px-5"
          aria-label="Share workout summary"
        >
          <Icon name="share" size={16} />
        </button>
        <button
          onClick={guard(save)}
          disabled={!logDate || logDate > today}
          className="btn-primary min-h-[54px] flex-1 text-[16px]"
        >
          Save
        </button>
      </div>
      <div className="mt-2 flex justify-center gap-1 [&>*]:whitespace-nowrap [&>*]:px-3">
        {remaining > 0 && (
          <button onClick={onKeepGoing} className="btn-ghost">
            Keep going
          </button>
        )}
        <button onClick={onAddExercise} className="btn-ghost">
          Add exercise
        </button>
        <button onClick={() => setConfirmDiscard(true)} className="btn-danger-ghost">
          Discard
        </button>
      </div>
      <DiscardConfirm open={confirmDiscard} onClose={() => setConfirmDiscard(false)} />
    </div>
  )
}

function DiscardConfirm({ open, onClose }) {
  const { dispatch, toast } = useApp()
  return (
    <ConfirmDialog
      open={open}
      title="Discard workout?"
      message="Nothing will be saved."
      confirmLabel="Discard"
      onConfirm={() => {
        dispatch({ type: 'SET_ACTIVE_WORKOUT', session: null })
        toast('Workout discarded', 'info')
      }}
      onClose={onClose}
    />
  )
}
