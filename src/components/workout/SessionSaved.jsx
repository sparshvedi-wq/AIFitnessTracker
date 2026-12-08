import { useEffect, useRef, useState } from 'react'
import Modal from '../Modal.jsx'
import Icon from '../Icon.jsx'
import { nextTimeNotes } from '../../lib/next-time.js'
import { profileOf } from '../../lib/planner.js'
import { count } from '../../lib/presentation.js'
import { findExercise } from '../../lib/exercises.js'
import { preferredLoadQuestion } from '../../lib/engine/load-preference.js'
import { metaOf } from '../../lib/catalog/index.js'
import { chooseQuestion } from '../../lib/engine/feedback.js'
import { answerEvent, dismissEvent } from '../../lib/engine/learning.js'
import { useApp } from '../../store/AppContext.jsx'
import { firstSessionAchievement } from '../../lib/milestones.js'
import { feel } from '../../lib/coach.js'
import FirstWorkoutCelebration from './FirstWorkoutCelebration.jsx'
import useFreshTapGuard from '../useFreshTapGuard.js'

export default function SessionSaved({ workout, onClose }) {
  const { state, dispatch, today } = useApp()
  const [achievement] = useState(() => firstSessionAchievement(state, workout, today))
  const [celebrating, setCelebrating] = useState(Boolean(achievement))
  // The sheet replaces the full-screen milestone in place, without a fresh slide-in.
  const [fromCelebration, setFromCelebration] = useState(false)
  // Done sits where Save (or the milestone's continue button) just was.
  const guard = useFreshTapGuard(celebrating)
  const felt = useRef(false)
  useEffect(() => {
    if (felt.current) return
    felt.current = true
    feel(state.settings.workout, achievement ? 'celebrate' : 'success')
  }, [achievement, state.settings.workout])
  useEffect(() => {
    if (!achievement || state.settings.milestones?.firstSession) return
    dispatch({
      type: 'UPDATE_SETTINGS',
      patch: { milestones: { ...state.settings.milestones, firstSession: achievement.workoutId } },
    })
  }, [achievement, state.settings.milestones, dispatch])
  // Pain or soreness means no push for more next time.
  // Worked out once when the sheet opens, from the same model as the next plan.
  const [next] = useState(() =>
    ['pain', 'soreness', 'unwell'].includes(workout.finishReason)
      ? []
      : nextTimeNotes(workout, profileOf(state), workout.unit, state.customExercises, {
          workouts: state.workouts,
          learning: state.learning,
          metrics: state.metrics,
        }),
  )
  // At most one optional question, chosen once when the sheet opens.
  const [question] = useState(() => {
    const saved = state.workouts.find((w) => w.id === workout.id) || workout
    return chooseQuestion(state, saved, { now: Date.now(), today })
  })
  const [loadChoice] = useState(() => {
    const choice = preferredLoadQuestion(state, workout)
    return choice && metaOf(choice.exId)?.load !== 'assist' ? choice : null
  })
  const [loadChoiceDone, setLoadChoiceDone] = useState(false)
  const useLoadChoice =
    loadChoice && (!question || question.question === 'again' || question.question === 'effort')
  const [answer, setAnswer] = useState(null)
  const [detail, setDetail] = useState('')
  const [hidden, setHidden] = useState(false)
  const settled = useRef(false)
  const record = (value, extra = '') => {
    settled.current = true
    dispatch({
      type: 'LEARNING_EVENT',
      event: answerEvent({
        exId: question.exId,
        question: question.question,
        value,
        place: question.place,
        workoutId: question.workoutId,
        detail: extra,
        at: Date.now(),
      }),
    })
  }
  const dismiss = () => {
    // A dismissal is never an answer; it only spaces out future questions.
    if (useLoadChoice && !loadChoiceDone && !settled.current) {
      settled.current = true
      dispatch({
        type: 'LEARNING_EVENT',
        event: dismissEvent({
          exId: loadChoice.exId,
          question: 'load',
          workoutId: workout.id,
          at: Date.now(),
        }),
      })
    } else if (!useLoadChoice && question && !settled.current) {
      settled.current = true
      dispatch({
        type: 'LEARNING_EVENT',
        event: dismissEvent({
          exId: question.exId,
          question: question.question,
          workoutId: question.workoutId,
          at: Date.now(),
        }),
      })
    }
  }
  const close = () => {
    if (!celebrating) dismiss()
    onClose()
  }
  const name = question ? findExercise(question.exId, state.customExercises)?.name : ''
  // After the milestone, the sheet only opens when it has something to add.
  const more = Boolean(useLoadChoice || question || next.length || workout.newBests > 0)
  if (celebrating)
    return (
      <FirstWorkoutCelebration
        achievement={achievement}
        last={!more}
        onClose={close}
        onContinue={() => {
          if (!more) {
            onClose()
            return
          }
          setFromCelebration(true)
          setCelebrating(false)
        }}
      />
    )
  return (
    <Modal
      open
      animate={!fromCelebration}
      onClose={close}
      title="Saved"
      footer={
        <button className="btn-primary min-h-12 w-full" onClick={guard(close)}>
          Done
        </button>
      }
    >
      <div className="pb-3 pt-1">
        <p className="text-[17px] font-semibold text-ink2">
          {workout.newBests > 0 ? count(workout.newBests, 'new best') : 'Nice work.'}
        </p>
        {useLoadChoice && !loadChoiceDone && (
          <button
            className="btn-secondary mt-4 min-h-12 w-full"
            onClick={() => {
              setLoadChoiceDone(true)
              dispatch({
                type: 'LEARNING_EVENT',
                event: { ...loadChoice, kind: 'load-limit', question: 'load', at: Date.now() },
              })
            }}
          >
            Keep {loadChoice.name} at {Number(loadChoice.weight.toFixed(1))} {loadChoice.unit} next time
          </button>
        )}
        {!useLoadChoice && question && !hidden && (
          <section className="mt-5 rounded-tuck bg-surface2 p-4" aria-labelledby="feedback-question">
            <div className="flex items-start justify-between gap-3">
              <h4 id="feedback-question" className="text-[15px] font-semibold leading-snug">
                <span className="mb-1 block text-[14px] text-muted">{name}</span>
                {question.prompt}
              </h4>
              {!answer && (
                <button
                  className="icon-btn !h-9 !w-9 shrink-0"
                  aria-label="Skip this question"
                  onClick={() => {
                    dismiss()
                    setHidden(true)
                  }}
                >
                  <Icon name="x" size={16} />
                </button>
              )}
            </div>
            {!answer ? (
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={question.prompt}>
                {question.answers.map(([value, label]) => (
                  <button
                    key={value}
                    className="chip bg-surface"
                    onClick={() => {
                      setAnswer(value)
                      record(value)
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-3" role="status">
                {answer !== 'unsure' && (
                  <form
                    className="mt-3 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (detail.trim()) record(answer, detail)
                      setHidden(true)
                    }}
                  >
                    <input
                      className="input"
                      aria-label="Why?"
                      placeholder="Why?"
                      maxLength={140}
                      value={detail}
                      onChange={(e) => setDetail(e.target.value)}
                    />
                    <button className="btn-secondary shrink-0 !px-4" type="submit">
                      {detail.trim() ? 'Add' : 'Done'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </section>
        )}
        {next.length > 0 && (
          <section className="mt-6 rounded-tuck bg-surface2 p-4">
            <h4 className="text-[14px] font-semibold">Next time</h4>
            <ul className="mt-2 divide-y divide-line">
              {next.map((n) => (
                <li key={n.exId} className="py-2.5">
                  <span className="flex items-baseline justify-between gap-3 text-[15px]">
                    <span className="min-w-0 truncate">{n.name}</span>
                    <span className="num shrink-0 text-[17px]">{n.change}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Modal>
  )
}
