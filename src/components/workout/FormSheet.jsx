// Exercise guide: real technique cues, muscle information and common mistakes.

import { useState } from 'react'
import Modal from '../Modal.jsx'
import Icon from '../Icon.jsx'
import ExerciseVisualGuide from './ExerciseVisualGuide.jsx'
import { formGuide } from '../../lib/form.js'
import { findExercise } from '../../lib/exercises.js'
import { useApp } from '../../store/AppContext.jsx'
import { exerciseNote, withExerciseNote } from '../../lib/exercise-notes.js'
import { exerciseSignals, learnedSummary, resetEvent, retryEvent } from '../../lib/engine/learning.js'
import { ExerciseLibrary } from './StrengthControls.jsx'

const TABS = ['How', 'Muscles', 'Avoid']

export default function FormSheet(props) {
  return props.open && props.exercise ? <GuideContent key={props.exercise.exId} {...props} /> : null
}
function GuideContent({ open, onClose, exercise, location, closeLabel = 'Done', onStart }) {
  const { state, dispatch, toast, today } = useApp()
  const [tab, setTab] = useState(0)
  const signal = exerciseSignals(state, { now: Date.now(), today, place: location || null }).get(
    exercise?.exId,
  )
  const learned = learnedSummary(signal)
  const [note, setNote] = useState(() => exerciseNote(state.settings.exerciseNotes, exercise.exId, location))
  if (!exercise) return null
  const definition = findExercise(exercise.exId, state.customExercises) || exercise
  const technique = definition.cues || []
  const guide = formGuide(exercise.exId, definition.muscle)
  const excluded = (state.settings.training.excludedExercises || []).includes(exercise.exId)
  const items =
    tab === 0
      ? technique.map((cue) => ({ t: cue }))
      : tab === 1
        ? [{ t: guide.muscles.primary }, guide.muscles.secondary && { t: guide.muscles.secondary }].filter(
            Boolean,
          )
        : guide.mistakes.map((m) => ({ t: m }))

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={exercise.name}
      footer={
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className={`${onStart ? 'btn-secondary' : 'btn-primary'} min-h-12 flex-1`}
          >
            {closeLabel}
          </button>
          {onStart && (
            <button className="btn-primary min-h-12 flex-1" onClick={onStart}>
              Start
            </button>
          )}
        </div>
      }
    >
      <div className="no-scrollbar -mx-[22px] mt-4 flex gap-1.5 overflow-x-auto px-[22px]">
        {TABS.map((t, i) => (
          <button
            key={t}
            aria-pressed={tab === i}
            onClick={() => setTab(i)}
            className={`chip ${tab === i ? 'chip-active' : 'bg-surface2'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 0 && <ExerciseVisualGuide key={exercise.exId} exercise={exercise} />}
      <ol className="mt-4 space-y-2">
        {items.map((it, i) => (
          <li key={i} className="flex items-start gap-3 rounded-2xl bg-surface2 px-4 py-4">
            <span
              className={`dot mt-0.5 h-7 w-7 ${tab === 2 ? 'text-muted' : 'num text-[16px] text-accent'}`}
            >
              {tab === 2 ? (
                <Icon name="info" size={17} />
              ) : tab === 1 ? (
                <Icon name={i === 0 ? 'target' : 'train'} size={19} />
              ) : (
                i + 1
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-medium leading-snug">{it.t}</span>
            </span>
          </li>
        ))}
      </ol>
      {tab === 1 && <ExerciseLibrary exId={exercise.exId} place={location || null} />}
      {learned.length > 0 && (
        <section className="mt-4 border-t border-line pt-3" aria-label="What Tally has learned">
          <h3 className="text-[14px] font-semibold">What we know</h3>
          <ul className="mt-2 space-y-1 text-[13px] text-ink2">
            {learned.map((l) => (
              <li key={l.code}>{l.text}</li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            {(signal?.comfort.restricted || signal?.explicitDislike) && (
              <button
                className="chip bg-surface2"
                onClick={() => {
                  dispatch({
                    type: 'LEARNING_EVENT',
                    event: retryEvent({ exId: exercise.exId, at: Date.now() }),
                  })
                  toast('Back in your workouts', 'info')
                }}
              >
                Try it again
              </button>
            )}
            <button
              className="chip bg-surface2"
              onClick={() => {
                dispatch({
                  type: 'LEARNING_EVENT',
                  event: resetEvent({ exId: exercise.exId, at: Date.now() }),
                })
                toast('Reset', 'info')
              }}
            >
              Reset
            </button>
          </div>
        </section>
      )}
      <details className="mt-4 border-t border-line">
        <summary className="min-h-12 cursor-pointer py-3 text-[14px] font-semibold">Notes</summary>
        <label className="block text-[13px] text-muted">
          <span className="sr-only">Note</span>
          <textarea
            aria-label="Exercise note"
            className="input mt-2"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Seat height, grip…"
          />
        </label>
        <button
          className="btn-secondary mt-3 w-full"
          onClick={() => {
            dispatch({
              type: 'UPDATE_SETTINGS',
              patch: {
                exerciseNotes: withExerciseNote(state.settings.exerciseNotes, exercise.exId, location, note),
              },
            })
            toast('Saved')
          }}
        >
          Save note
        </button>
        <button
          className="btn-ghost mt-2 w-full"
          aria-pressed={(state.settings.favoriteExercises || []).includes(exercise.exId)}
          onClick={() => {
            const favorites = state.settings.favoriteExercises || []
            dispatch({
              type: 'UPDATE_SETTINGS',
              patch: {
                favoriteExercises: favorites.includes(exercise.exId)
                  ? favorites.filter((id) => id !== exercise.exId)
                  : [...favorites, exercise.exId],
              },
            })
          }}
        >
          {(state.settings.favoriteExercises || []).includes(exercise.exId)
            ? 'Remove from favorites'
            : 'Add to favorites'}
        </button>
        <button
          className="btn-ghost w-full"
          aria-pressed={excluded}
          onClick={() => {
            const list = state.settings.training.excludedExercises || []
            dispatch({
              type: 'UPDATE_SETTINGS',
              patch: {
                training: {
                  ...state.settings.training,
                  excludedExercises: excluded
                    ? list.filter((id) => id !== exercise.exId)
                    : [...list, exercise.exId],
                },
              },
            })
            toast(excluded ? 'Back in your workouts' : 'Gone from your workouts', 'info')
          }}
        >
          {excluded ? 'Use it again' : 'Never give me this'}
        </button>
      </details>
    </Modal>
  )
}
