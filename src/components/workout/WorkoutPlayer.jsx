// Focused workout player: one exercise, its dose and the next action.
// The full plan, editing tools and session stats live in the workout menu.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from '../../store/AppContext.jsx'
import {
  WEIGHT_STEP,
  addSet,
  appendExercise,
  bestLifts,
  completeSet,
  currentSet,
  describeBest,
  describeSets,
  elapsedMs,
  finish,
  fmtClock,
  fmtNum,
  jumpTo,
  keepGoing,
  lastPerformance,
  makeSessionExercise,
  pause,
  removeExercise,
  resume,
  roundInfo,
  setCounts,
  skipExercise,
  skipRest,
  startSetTimer,
  suggestTarget,
  totals,
  unskipExercise,
  undoLastSet,
  beginPrepared,
  isAssisted,
  loadReady,
  startAfterIntro,
} from '../../lib/workout.js'
import { MONTHS, fromKey } from '../../lib/date.js'
import { unlockAudio } from '../../lib/coach.js'
import Icon from '../Icon.jsx'
import ConfirmDialog from '../ConfirmDialog.jsx'
import Modal from '../Modal.jsx'
import ExercisePicker from './ExercisePicker.jsx'
import FormSheet from './FormSheet.jsx'
import WorkoutSummary from './WorkoutSummary.jsx'
import WorkoutAdjustments from './WorkoutAdjustments.jsx'
import { metaOf } from '../../lib/catalog/index.js'
import { availableLoads, fitAvailableLoad } from '../../lib/preferences.js'
import useDialogAccessibility from '../useDialogAccessibility.js'
import { movementAllowed } from '../../lib/movement-preferences.js'
import { loadKind, plateBreakdown, startingLoadChoices, stepLoad } from '../../lib/starting-loads.js'
import { exerciseNote } from '../../lib/exercise-notes.js'
import { tallySessions } from '../../lib/milestones.js'
import FirstSessionIntro from './FirstSessionIntro.jsx'
import QuickWorkoutActions from './QuickWorkoutActions.jsx'
import { skipWithUndo, undoQuickSkip, SKIP_REASONS } from '../../lib/workout-quick-actions.js'
import { SetNumberCard, SetNumberField, WorkoutInfo } from './SetControls.jsx'
import { setEntryPatch } from '../../lib/set-entry.js'
import { exerciseThumb } from '../../lib/exercise-thumbs.js'
import useFreshTapGuard from '../useFreshTapGuard.js'
import { profileOf } from '../../lib/planner.js'
import { strengthNote, strengthTarget } from '../../lib/strength/index.js'
import {
  acceptTest,
  applyManualEntry,
  correctLoggedReps,
  declineTest,
  logSet,
  logShortSet,
  markTooHeavy,
  setWorkingWeight,
  testOffer,
} from '../../lib/strength/session.js'
import {
  AdjustedNote,
  CouldntSheet,
  FeelPrompt,
  StrengthFacts,
  TestOffer,
  TestResult,
  WorkingWeightSheet,
  exerciseMode,
  useStrengthContext,
} from './StrengthControls.jsx'

export default function WorkoutPlayer({ session, now, onMinimize, onSaved }) {
  const { state, dispatch, today, toast, getActiveWorkout } = useApp()
  const [formOpen, setFormOpen] = useState(false)
  const [picking, setPicking] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editingAt, setEditingAt] = useState(null)
  const [editingField, setEditingField] = useState(null)
  const [adjustment, setAdjustment] = useState(null)
  // "I couldn't do this": { coord, step } for the set it is about.
  const [couldnt, setCouldnt] = useState(null)
  const [workingWeight, setWorkingWeightOpen] = useState(false)
  const strengthCtx = useStrengthContext(session)
  const update = (fn) => {
    unlockAudio()
    dispatch({
      type: 'SET_ACTIVE_WORKOUT',
      session: fn(state.activeWorkout, Date.now()),
    })
  }

  function addExercise(def) {
    if (!movementAllowed(def.id, session.movement)) return
    const item =
      def.type === 'time'
        ? { exId: def.id, sets: 3, sec: 30, restSec: 45 }
        : { exId: def.id, sets: 3, reps: 10, restSec: 90 }
    if (session.schedule?.lighter) {
      item.sets = session.schedule.muscles?.includes(def.muscle) ? 1 : 2
      if (def.type === 'time') item.sec = 20
      else item.reps = 8
    }
    item.unilateral = Boolean(metaOf(def.id)?.perSide && def.type === 'reps')
    const last = lastPerformance(state.workouts, def.id, session.unit)
    // The same adaptive weights as planned exercises; simple rules only for
    // timed and assisted movements the model doesn't cover.
    const p = { ...profileOf(state), ...(session.equipmentProfile || {}) }
    const live = strengthCtx()
    const adaptive = strengthTarget({
      exId: def.id,
      def,
      workouts: state.workouts,
      customExercises: state.customExercises,
      learning: state.learning,
      unit: session.unit,
      today,
      now: live.now,
      goal: p.goal,
      experience: p.experience,
      easy: Boolean(session.schedule?.lighter || live.easy),
      sizes: live.sizes,
      sets: item.sets,
    })
    if (adaptive && def.type === 'reps') {
      item.reps = adaptive.reps
      item.repRange = adaptive.range
      item.targetRir = adaptive.rir
    }
    const { target, note, up } =
      adaptive && (adaptive.weight !== null || adaptive.mode === 'reps')
        ? {
            target: { reps: adaptive.reps, sec: null, weight: adaptive.weight },
            note: session.schedule?.lighter
              ? 'Lighter around your activity.'
              : strengthNote(adaptive, session.unit),
            up: adaptive.up,
          }
        : session.schedule?.lighter
          ? {
              target: {
                reps: item.reps,
                sec: item.sec,
                weight:
                  def.weighted && last
                    ? Math.max(...last.sets.map((s) => s.weight || 0)) * 0.85 || null
                    : null,
              },
              note: 'Lighter around your activity.',
              up: false,
            }
          : suggestTarget(def, item, last, session.unit)
    target.weight = fitAvailableLoad(
      target.weight,
      availableLoads(
        session.equipmentProfile || state.settings.training,
        session.location || state.settings.training.location,
        def.id,
      ),
    )
    update((s) => appendExercise(s, makeSessionExercise(def, item, target, { last, note, up })))
  }

  // Skips the rest of the current exercise with a reason, with Undo.
  function skipWithReason(reason) {
    const live = getActiveWorkout()
    if (!live) return
    const change = skipWithUndo(live, Date.now(), reason)
    update(() => change.after)
    toast('Exercise skipped', 'info', {
      label: 'Undo',
      onClick: () => {
        const restored = undoQuickSkip(getActiveWorkout(), change)
        if (restored) dispatch({ type: 'SET_ACTIVE_WORKOUT', session: restored })
        else toast('Can’t undo that now', 'info')
      },
    })
  }

  if (session.phase === 'done') {
    return (
      <Screen onClose={onMinimize}>
        <WorkoutSummary
          session={session}
          now={now}
          onKeepGoing={() => update(keepGoing)}
          onClose={onMinimize}
          onSaved={onSaved}
          onAddExercise={() => setPicking(true)}
        />
        <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={addExercise} />
      </Screen>
    )
  }

  const cur = currentSet(session)
  const { done, total } = setCounts(session)
  const paused = Boolean(session.pausedAt)

  // The very first session gets one calm screen of its own before set one.
  if (
    !session.introSeen &&
    done === 0 &&
    session.exercises.length > 0 &&
    !['sport', 'manual'].includes(session.kind) &&
    !tallySessions(state.workouts, today).length
  )
    return (
      <Screen onClose={onMinimize}>
        <FirstSessionIntro
          weighted={session.exercises.some((e) => e.weighted)}
          onMinimize={onMinimize}
          // Time spent reading this screen is not training time.
          onStart={() => update(startAfterIntro)}
        />
      </Screen>
    )

  return (
    <Screen
      onClose={onMinimize}
      stepKey={`${session.id}:${session.phase}:${session.cursor?.ex}:${session.cursor?.set}:${paused}`}
    >
      {/* Top bar */}
      <header className="flex items-center gap-3">
        <button onClick={onMinimize} className="icon-btn" aria-label="Minimize workout">
          <Icon name="chevronDown" size={20} strokeWidth={2.2} />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-[17px] font-bold">
            {cur && roundInfo(session)
              ? `Round ${roundInfo(session).round} of ${roundInfo(session).rounds}`
              : session.name}
          </p>
        </div>
        {session.startedAt && session.phase !== 'prepared' && !paused && (
          <button
            onClick={() => update(paused ? resume : pause)}
            className="icon-btn h-11 w-11"
            aria-label={paused ? 'Resume workout' : 'Pause workout'}
          >
            <Icon name={paused ? 'play' : 'pause'} size={17} />
          </button>
        )}
        <button
          onClick={() => setQuickOpen(true)}
          className="icon-btn h-11 w-11"
          aria-label="Quick workout actions"
        >
          <Icon name="more" size={21} />
        </button>
      </header>

      {/* Progress */}
      {total > 0 && (
        <div
          className="mt-5 h-1 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label="Completed sets"
          aria-valuenow={done}
          aria-valuemin={0}
          aria-valuemax={total}
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
      )}

      {/* Current step */}
      {session.phase === 'between' ? (
        <section className="workout-intermission my-auto py-8">
          <span className="icon-tile mb-5 text-accent">
            <Icon name="check" size={24} />
          </span>
          <h2 className="big">{cur?.ex.name}</h2>
          <button className="btn-primary mt-7 min-h-14 w-full" onClick={() => setPicking(true)}>
            <Icon name="plus" size={18} />
            Next exercise
          </button>
          <button
            className="btn-secondary mt-3 min-h-12 w-full"
            onClick={() => update((s, n) => keepGoing(addSet(s), n))}
          >
            Another set
          </button>
          <button className="btn-ghost mt-3 min-h-12 w-full" onClick={() => update(finish)}>
            Finish
          </button>
          {session.lastLogged && (
            <button className="btn-ghost min-h-11 w-full text-[14px]" onClick={() => update(undoLastSet)}>
              Undo last set
            </button>
          )}
        </section>
      ) : session.phase === 'prepared' ? (
        <section className="workout-intermission mt-7 rounded-hero bg-surface p-5">
          <span className="icon-tile mb-5 !h-14 !w-14 !rounded-2xl text-accent">
            <Icon name="train" size={28} />
          </span>
          <h2 className="big">Ready?</h2>
          <button className="btn-primary mt-5 h-14 w-full" onClick={() => update(beginPrepared)}>
            Start
          </button>
        </section>
      ) : !cur ? (
        <EmptyStart onAdd={() => setPicking(true)} />
      ) : paused ? (
        <Paused session={session} onResume={() => update(resume)} />
      ) : session.phase === 'ready' ? (
        <Countdown
          title="Get ready"
          sub={cur.ex.name}
          ms={Math.min(session.phaseTotal, session.phaseEndsAt - now)}
          total={session.phaseTotal}
          onSkip={() => update(skipRest)}
          skipLabel="Start now"
        />
      ) : session.phase === 'rest' ? (
        <Rest
          session={session}
          update={update}
          strengthCtx={strengthCtx}
          onShort={(coord) => setCouldnt({ coord, step: 'reps' })}
          onForm={() => setFormOpen(true)}
          onEdit={(field) => {
            setEditingField(field)
            setEditing(true)
          }}
        />
      ) : (
        <Work
          session={session}
          now={now}
          update={update}
          strengthCtx={strengthCtx}
          onCouldnt={() => setCouldnt({ coord: session.cursor, step: 'why' })}
          onTooHeavy={() => {
            // One tap: lighter right away, with a way back.
            const live = getActiveWorkout() || session
            const at = Date.now()
            const next = markTooHeavy(live, strengthCtx(at), at, { soft: true })
            const before = currentSet(live)?.set
            const after = currentSet(next)?.set
            if (!before || !after || after.weight === before.weight) {
              toast('That’s the lightest. Try fewer reps.', 'info')
              return
            }
            dispatch({ type: 'SET_ACTIVE_WORKOUT', session: next })
            const assist = isAssisted(currentSet(next).ex.exId)
            toast(
              assist
                ? `More help: ${fmtNum(after.weight)} ${session.unit}`
                : `Now ${fmtNum(after.weight)} ${session.unit} × ${after.reps}`,
              'info',
              {
                label: 'Undo',
                onClick: () => {
                  const now = getActiveWorkout()
                  const same =
                    now?.id === live.id &&
                    now.cursor?.ex === live.cursor.ex &&
                    now.cursor?.set === live.cursor.set &&
                    currentSet(now)?.set.status === 'todo'
                  if (same) dispatch({ type: 'SET_ACTIVE_WORKOUT', session: live })
                  else toast('Too late to undo', 'info')
                },
              },
            )
          }}
          onForm={() => setFormOpen(true)}
          onEdit={(field) => {
            setEditingField(field)
            setEditing(true)
          }}
        />
      )}
      {couldnt && (
        <CouldntSheet
          key={`${couldnt.coord?.ex}:${couldnt.coord?.set}:${couldnt.step}`}
          open
          session={session}
          coord={couldnt.coord}
          initialStep={couldnt.step}
          mode={exerciseMode(session.exercises[couldnt.coord?.ex], state.customExercises)}
          onClose={() => setCouldnt(null)}
          onTooHeavy={() => {
            const live = getActiveWorkout() || session
            const at = Date.now()
            const next = markTooHeavy(live, strengthCtx(at), at)
            // Nothing lighter to move to: keep the set as it was instead of
            // planning the same weight for a single rep.
            if (currentSet(next)?.set.weight === currentSet(live)?.set.weight) {
              toast('That’s the lightest you have. Swap it or skip it.', 'info', {
                label: 'Swap',
                onClick: () => setAdjustment('swap'),
              })
              return
            }
            dispatch({ type: 'SET_ACTIVE_WORKOUT', session: next })
          }}
          onReps={(reps) =>
            update((s, n) => {
              const c = couldnt.coord
              return s.exercises[c.ex]?.sets[c.set]?.status === 'done'
                ? correctLoggedReps(s, c, reps, strengthCtx(n))
                : logShortSet(s, reps, strengthCtx(n), n)
            })
          }
          onPain={() => skipWithReason('pain')}
          onSwap={() => setAdjustment('swap')}
          onType={() => {
            setEditingField(null)
            setEditing(true)
          }}
        />
      )}
      {workingWeight && cur && (
        <WorkingWeightSheet
          open
          exercise={cur.ex}
          mode={exerciseMode(cur.ex, state.customExercises)}
          unit={session.unit}
          onClose={() => setWorkingWeightOpen(false)}
          onSave={(numbers) => {
            const now = Date.now()
            const { session: next, event } = setWorkingWeight(
              getActiveWorkout() || session,
              session.cursor.ex,
              numbers,
              strengthCtx(now),
              now,
            )
            if (event) dispatch({ type: 'LEARNING_EVENT', event })
            dispatch({ type: 'SET_ACTIVE_WORKOUT', session: next })
            setWorkingWeightOpen(false)
            toast(numbers.reps ? 'Saved' : 'Starting fresh', 'info')
          }}
        />
      )}

      {quickOpen && (
        <QuickWorkoutActions
          session={session}
          onClose={() => setQuickOpen(false)}
          onSkip={(reason) => {
            setQuickOpen(false)
            skipWithReason(reason)
          }}
          onSwap={() => {
            setQuickOpen(false)
            setAdjustment('swap')
          }}
          onShorten={() => {
            setQuickOpen(false)
            setAdjustment('shorten')
          }}
          onFinish={() => {
            setQuickOpen(false)
            update(finish)
          }}
          onEnd={() => {
            setQuickOpen(false)
            setConfirm(true)
          }}
          onMore={() => {
            setQuickOpen(false)
            setMenuOpen(true)
          }}
        />
      )}
      <More
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        session={session}
        update={update}
        onPlan={() => {
          setMenuOpen(false)
          setPlanOpen(true)
        }}
        onForm={() => {
          setMenuOpen(false)
          setFormOpen(true)
        }}
        onAdd={() => {
          setMenuOpen(false)
          setPicking(true)
        }}
        onReplace={() => {
          setMenuOpen(false)
          setAdjustment('swap')
        }}
        onShorten={() => {
          setMenuOpen(false)
          setAdjustment('shorten')
        }}
        onPlace={() => {
          setMenuOpen(false)
          setAdjustment('place')
        }}
        onLog={() => {
          setMenuOpen(false)
          update(completeSet)
        }}
        canFinish={done > 0}
        onWorkingWeight={() => setWorkingWeightOpen(true)}
        onFinish={() => {
          setMenuOpen(false)
          update(finish)
        }}
        onDiscard={() => {
          setMenuOpen(false)
          setConfirm(true)
        }}
      />
      <Modal open={planOpen} onClose={() => setPlanOpen(false)} title="Your plan">
        <Plan
          session={session}
          onEditLogged={(coord) => {
            setPlanOpen(false)
            setEditingField(null)
            setEditingAt(coord)
            setEditing(true)
          }}
          update={(fn) => {
            update(fn)
            setPlanOpen(false)
          }}
        />
      </Modal>
      {editing && (editingAt ? session.exercises[editingAt.ex] : cur?.ex) && (
        <EditSet
          key={editingAt ? `${editingAt.ex}:${editingAt.set}` : `${cur.ex.key}:${session.cursor.set}`}
          exercise={editingAt ? session.exercises[editingAt.ex] : cur.ex}
          set={editingAt ? session.exercises[editingAt.ex].sets[editingAt.set] : cur.set}
          unit={session.unit}
          focusField={editingField}
          loads={availableLoads(
            session.equipmentProfile || state.settings.training,
            session.location || state.settings.training.location,
            (editingAt ? session.exercises[editingAt.ex] : cur.ex).exId,
          )}
          onClose={() => {
            setEditing(false)
            setEditingAt(null)
          }}
          onSave={(patch) => {
            // Typed numbers are marked so the app never overwrites them.
            const coord = editingAt || session.cursor
            update((s) => applyManualEntry(s, coord, patch))
            setEditing(false)
            setEditingAt(null)
          }}
        />
      )}
      {adjustment && (
        <WorkoutAdjustments
          key={adjustment}
          mode={adjustment}
          session={session}
          onClose={() => setAdjustment(null)}
          onApply={(fn) => {
            update(fn)
            setAdjustment(null)
          }}
        />
      )}

      <FormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        exercise={cur?.ex}
        location={session.location}
      />
      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={addExercise}
        filterExercise={session.movement ? (e) => movementAllowed(e.id, session.movement) : undefined}
      />
      <ConfirmDialog
        open={confirm}
        title={done > 0 ? 'Discard workout?' : 'End this workout?'}
        message={done > 0 ? 'Your sets won’t be saved.' : 'Nothing is logged yet.'}
        confirmLabel={done > 0 ? 'Discard' : 'End workout'}
        onConfirm={() => dispatch({ type: 'SET_ACTIVE_WORKOUT', session: null })}
        onClose={() => setConfirm(false)}
      />
    </Screen>
  )
}

function Screen({ children, onClose, stepKey }) {
  const screen = useRef(null)
  useDialogAccessibility(screen, true, onClose)
  useLayoutEffect(() => {
    if (screen.current) screen.current.scrollTop = 0
  }, [stepKey])
  return (
    <div
      className="fixed inset-0 z-40 overflow-y-auto bg-bg animate-fade-in"
      role="dialog"
      ref={screen}
      tabIndex={-1}
      aria-modal="true"
      aria-label="Workout"
    >
      <div className="workout-screen mx-auto flex min-h-[100dvh] max-w-xl flex-col px-[22px] pb-[max(env(safe-area-inset-bottom),20px)] pt-[max(env(safe-area-inset-top),18px)]">
        {children}
      </div>
    </div>
  )
}

function EmptyStart({ onAdd }) {
  return (
    <section className="workout-intermission mt-7 rounded-hero bg-surface p-6 text-center">
      <h2 className="big">Log a workout</h2>
      <button onClick={onAdd} className="btn-primary mt-5 h-[52px] w-full">
        <Icon name="plus" size={18} strokeWidth={2.4} />
        Add exercise
      </button>
    </section>
  )
}

function Paused({ session, onResume }) {
  const cur = currentSet(session)
  return (
    <section className="workout-intermission mt-7 rounded-hero bg-surface p-6 text-center">
      <h2 className="big">Paused</h2>
      {cur && <p className="mt-2 font-semibold text-muted">{cur.ex.name}</p>}
      {session.phase !== 'rest' && session.phaseLeft != null && (
        <p className="num mt-3 text-[40px]">{fmtClock(session.phaseLeft)}</p>
      )}
      <button onClick={onResume} className="btn-primary mt-5 h-[52px] w-full">
        <Icon name="play" size={14} filled strokeWidth={0} />
        Resume
      </button>
    </section>
  )
}

// Big countdown with a thin progress bar under it.
function Countdown({ title, sub, ms, total, onSkip, skipLabel, children, calm = false }) {
  const p = total ? Math.max(0, Math.min(1, ms / total)) : 0
  return (
    <section className="workout-intermission mt-7 rounded-hero bg-surface p-6 text-center">
      <p className="text-[13px] text-muted">{title}</p>
      {sub && <h2 className="mt-1 font-display text-[26px] leading-tight">{sub}</h2>}
      <p
        className={`num mt-3 leading-none ${calm ? 'text-[48px] text-ink2' : 'text-[clamp(88px,30vw,128px)]'}`}
        role="timer"
        aria-label={`${title}: ${fmtClock(ms)} left`}
      >
        {fmtClock(ms)}
      </p>
      <div className="mx-auto mt-6 h-1.5 max-w-[280px] overflow-hidden rounded-full bg-line">
        <div
          className="h-full origin-left rounded-full bg-accent transition-transform duration-100 ease-linear motion-reduce:transition-none"
          style={{ transform: `scaleX(${p})` }}
        />
      </div>
      {children}
      <button onClick={onSkip} className="btn-primary mt-5 h-[52px] w-full">
        {skipLabel}
      </button>
    </section>
  )
}

function Rest({ session, update, strengthCtx, onShort, onEdit, onForm }) {
  const cur = currentSet(session)
  // Start next set appears where Done was tapped.
  const guard = useFreshTapGuard(`${session.cursor?.ex}:${session.cursor?.set}`)
  const thumb = cur && exerciseThumb(cur.ex.exId)
  return (
    <section className="workout-stage mt-6 flex flex-1 flex-col">
      <h2 className="big text-[40px] leading-none">Rest</h2>
      <RestClock session={session} />
      <TestResult session={session} />
      <FeelPrompt session={session} update={update} strengthCtx={strengthCtx} onShort={onShort} />
      {cur && (
        <div className="flex items-center gap-4 rounded-[26px] bg-surface p-4">
          {thumb && (
            <button
              onClick={onForm}
              className="exercise-thumb workout-rest-next-thumb !h-[72px] !flex-[0_0_72px]"
              aria-label="How to do it"
            >
              <img src={thumb} alt="" />
            </button>
          )}
          <button
            className="min-h-[72px] min-w-0 flex-1 text-left"
            onClick={() => onEdit(cur.ex.type === 'time' ? 'sec' : cur.ex.weighted ? 'weight' : 'reps')}
            aria-label="Edit next set"
          >
            <span className="block text-[18px] font-bold leading-tight">{cur.ex.name}</span>
            <span className="mt-1.5 block text-[17px] font-semibold text-accent">
              {cur.ex.type === 'time'
                ? `${cur.set.sec} sec`
                : cur.ex.weighted && loadReady(cur.ex, cur.set)
                  ? `${fmtNum(cur.set.weight)} ${session.unit} × ${cur.set.reps}`
                  : `${cur.set.reps} reps`}
            </span>
          </button>
        </div>
      )}
      <div className="workout-action-dock mt-4">
        <button onClick={guard(() => update(skipRest))} className="btn-primary min-h-14 w-full text-[17px]">
          Next set
        </button>
        {session.lastLogged && (
          <button className="btn-ghost mt-2 min-h-11 w-full text-[14px]" onClick={() => update(undoLastSet)}>
            Undo
          </button>
        )}
      </div>
    </section>
  )
}

// How long this rest has lasted, next to the suggested rest. Rest never ends
// on its own; this only helps judge when to go again.
function RestClock({ session }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const started = session.restStartedAt
  if (!Number.isFinite(started)) return null
  const paused =
    (session.pausedMs || 0) - (session.restPausedMs || 0) + (session.pausedAt ? now - session.pausedAt : 0)
  const elapsed = Math.max(0, now - started - paused)
  const lastEx = session.exercises[session.lastLogged?.ex]
  const suggested = (lastEx?.restSec || 0) * 1000
  const share = suggested ? Math.min(1, elapsed / suggested) : 1
  return (
    <div className="rest-clock" aria-live="off">
      <svg viewBox="0 0 220 220" aria-hidden="true">
        <circle cx="110" cy="110" r="100" />
        <circle cx="110" cy="110" r="100" pathLength="1" strokeDasharray={`${share} 1`} />
      </svg>
      <p className="big">{fmtClock(elapsed)}</p>
      {suggested > 0 && elapsed >= suggested && <p>Ready</p>}
    </div>
  )
}

function Work({ session, now, update, strengthCtx, onCouldnt, onTooHeavy, onForm, onEdit }) {
  const { state } = useApp()
  // Simple (default): the app sets the numbers; tap one to change it.
  // Advanced: +/− buttons under each number too.
  const steppers = state.settings.workout?.weightControls === 'advanced'
  const { ex, set } = currentSet(session)
  const unit = session.unit
  const timed = ex.type === 'time'
  const running = timed && session.phaseEndsAt
  const left = running ? session.phaseEndsAt - now : 0
  const working = ex.sets.filter((s) => s.status !== 'skipped' && s.kind !== 'warmup')
  const place = working.indexOf(set) + 1
  // Both numbers share one size, as big as the longer one allows.
  const doseLength = Math.max(String(set.reps || 0).length, set.weight ? fmtNum(set.weight).length : 1)
  const pair = !timed && ex.weighted && steppers
  const doseSize = pair
    ? `clamp(36px, ${Math.min(20, 48 / doseLength)}vw, ${Math.min(88, 192 / doseLength)}px)`
    : `clamp(56px, min(17dvh, ${Math.min(34, 84 / doseLength)}vw), 136px)`
  const ownLoads = availableLoads(
    session.equipmentProfile || state.settings.training,
    session.location || state.settings.training.location,
    ex.exId,
  )
  const weightLabel = `${unit}${metaOf(ex.exId)?.load === 'assist' ? ' assistance' : metaOf(ex.exId)?.load === 'hand' ? ' / hand' : ''}`
  // Stepped numbers are the person's own, like typed ones.
  const editValue = (patch) => update((s) => applyManualEntry(s, s.cursor, patch))
  // The main button changes meaning in place (Start → Done early, or the next set).
  const guard = useFreshTapGuard(`${session.cursor.ex}:${session.cursor.set}:${running ? 'run' : 'idle'}`)

  const complete = () => {
    if (timed && running)
      update((s, n) =>
        completeSet(s, n, {
          sec: Math.max(1, Math.round((session.phaseTotal - left) / 1000)),
        }),
      )
    // A plain Done changes nothing; typed reps above or below the plan re-plan the rest.
    else update((s, n) => logSet(s, strengthCtx(n), n))
  }
  const offer = !running && loadReady(ex, set) ? testOffer(session) : null
  const loadMode = exerciseMode(ex, state.customExercises) === 'load'

  return (
    <section className="workout-stage mt-7 flex flex-1 flex-col">
      <button
        onClick={() => onEdit(null)}
        className="min-h-11 self-start pr-3 text-[17px] font-bold text-accent"
        aria-label="Change set type or numbers"
      >
        {set.kind === 'warmup' ? 'Warm-up' : `Set ${place} of ${working.length}`}
      </button>
      <h2 className="big mt-1 text-[clamp(34px,11vw,48px)] leading-none">{ex.name}</h2>
      <AdjustedNote
        ex={ex}
        unit={unit}
        onEdit={() => onEdit(timed ? 'sec' : ex.weighted ? 'weight' : 'reps')}
      />
      {ex.last && (
        <p className="mt-3 font-semibold text-muted">
          Last time {describeBest({ ...ex, sets: ex.last.sets }, unit)}
        </p>
      )}
      {exerciseNote(state.settings.exerciseNotes, ex.exId, session.location) && (
        <p className="mt-2 text-[14px] leading-relaxed text-ink2">
          {exerciseNote(state.settings.exerciseNotes, ex.exId, session.location)}
        </p>
      )}
      {set.test === 'pending' && ex.offer && (
        <p className="mt-2 text-[13px] text-accent" role="status">
          Just trying it
        </p>
      )}
      {offer && (
        <TestOffer
          offer={offer}
          unit={unit}
          assist={isAssisted(ex.exId)}
          each={metaOf(ex.exId)?.load === 'hand'}
          onYes={() => update(acceptTest)}
          onNo={() => update(declineTest)}
        />
      )}
      {ex.sideExtra && session.cursor.set === ex.sets.length - 1 && (
        <p className="mt-2 text-[13px] text-accent">
          One extra on your {ex.sideExtra.side} side, if it feels fine
        </p>
      )}

      {running ? (
        <div className="workout-dose mt-6 flex flex-1 flex-col items-center justify-center rounded-hero px-5 py-8 text-center">
          <p className="num text-[clamp(76px,26vw,112px)] leading-none">{fmtClock(left)}</p>
        </div>
      ) : (
        <div
          className="workout-dose mt-6 flex w-full flex-1 flex-col justify-center rounded-hero px-3 py-6 text-center"
          style={{ '--workout-dose-size': doseSize }}
          role="group"
          aria-label="Current set targets"
        >
          <div
            className={`flex w-full justify-center ${steppers ? 'items-stretch gap-3' : 'flex-col-reverse'}`}
          >
            <SetNumberCard
              label={timed ? 'seconds' : ex.unilateral ? 'reps / side' : 'reps'}
              value={timed ? set.sec : set.reps}
              steppers={steppers}
              onEdit={() => onEdit(timed ? 'sec' : 'reps')}
              onChange={(value) => editValue(timed ? { sec: value } : { reps: value })}
              stepTo={(value, direction) => Math.max(1, Math.round(value + direction * (timed ? 5 : 1)))}
            />
            {!timed && ex.weighted && (
              <SetNumberCard
                label={weightLabel}
                value={set.weight}
                steppers={steppers}
                display={loadReady(ex, set) ? fmtNum(set.weight) : '—'}
                onEdit={() => onEdit('weight')}
                onChange={(weight) => editValue({ weight })}
                stepTo={(value, direction) => {
                  const next = stepLoad(value, direction, WEIGHT_STEP[unit] || 5, ownLoads)
                  return next > 0 || (next === 0 && isAssisted(ex.exId)) ? next : value
                }}
              />
            )}
          </div>
        </div>
      )}

      <div className="workout-action-dock">
        {timed && !running ? (
          <button
            onClick={guard(() => update(startSetTimer))}
            className="btn-primary mt-5 h-16 w-full shrink-0 text-[18px]"
          >
            <Icon name="play" size={13} filled strokeWidth={0} />
            Start
          </button>
        ) : (
          <button
            onClick={guard(!loadReady(ex, set) ? () => onEdit('weight') : complete)}
            className="btn-primary mt-5 h-16 w-full shrink-0 text-[18px]"
          >
            {!loadReady(ex, set) ? 'Pick a weight' : 'Done'}
          </button>
        )}
        {loadReady(ex, set) && set.kind !== 'warmup' && !running && loadMode && (
          <div className="mt-2 grid shrink-0 grid-cols-2 gap-2">
            <button onClick={guard(onTooHeavy)} className="btn-secondary min-h-12 text-[15px]">
              Too heavy
            </button>
            <button onClick={onForm} className="btn-secondary min-h-12 text-[15px]">
              How to do it
            </button>
          </div>
        )}
        {!(loadReady(ex, set) && set.kind !== 'warmup' && !running && loadMode) && (
          <button onClick={onForm} className="btn-secondary mt-2 min-h-12 w-full shrink-0 text-[15px]">
            How to do it
          </button>
        )}
        {loadReady(ex, set) && set.kind !== 'warmup' && !running && (
          <button
            onClick={onCouldnt}
            className="btn-ghost min-h-11 w-full shrink-0 text-[15px] font-semibold text-ink2"
          >
            I can’t do this
          </button>
        )}
      </div>
    </section>
  )
}

function Plan({ session, update, onEditLogged }) {
  const cur = session.cursor
  const [expanded, setExpanded] = useState(cur?.ex)
  return (
    <section className="mt-2">
      <div className="mt-2.5 rounded-tuck bg-surface px-4">
        {session.exercises.map((e, i) => {
          const isCur = cur?.ex === i
          const first = e.sets[0]
          const allDone = Boolean(first) && e.sets.every((s) => s.status === 'done')
          const skipped = Boolean(first) && e.sets.every((s) => s.status === 'skipped')
          const firstTodo = e.sets.findIndex((s) => s.status === 'todo')
          const remaining = e.sets.filter((s) => s.status !== 'skipped').length
          const target = e.type === 'time' ? `${first?.sec}s` : first?.reps
          const planText = first ? `${remaining} × ${target}` : 'No sets'
          return (
            <div key={e.key} className={i ? 'border-t border-line' : ''}>
              <button
                onClick={() =>
                  skipped
                    ? update((s) => unskipExercise(s, i))
                    : allDone
                      ? setExpanded(expanded === i ? null : i)
                      : firstTodo >= 0 && !isCur && update((s, n) => jumpTo(s, { ex: i, set: firstTodo }, n))
                }
                className="flex w-full items-center gap-3.5 py-3.5 text-left"
              >
                <span
                  className={`dot h-6 w-6 ${allDone ? 'bg-ink text-on-paper' : isCur ? 'border-2 border-accent' : 'border-[1.5px] border-outline'}`}
                >
                  {allDone && <Icon name="check" size={12} strokeWidth={3} />}
                  {isCur && !allDone && <span className="h-2 w-2 rounded-full bg-accent" />}
                </span>
                <span
                  className={`min-w-0 flex-1 truncate text-[15px] ${isCur ? 'font-bold' : 'font-medium'} ${allDone || skipped ? 'text-faint' : ''} ${skipped ? 'line-through' : ''}`}
                >
                  {e.name}
                </span>
                <span className="text-[13px] tabular-nums text-muted">{skipped ? 'Restore' : planText}</span>
              </button>
              {(isCur || expanded === i) && (
                <div className="-mt-1 flex flex-wrap gap-2 pb-3.5">
                  {e.sets.map((s, j) => {
                    const here = j === cur.set
                    return (
                      <button
                        key={j}
                        onClick={() =>
                          s.status === 'done'
                            ? onEditLogged({ ex: i, set: j })
                            : !here && update((x, n) => jumpTo(x, { ex: i, set: j }, n))
                        }
                        className={`min-h-12 min-w-[64px] flex-1 rounded-xl px-2 py-2 text-center leading-none ${
                          here
                            ? 'border-[1.5px] border-accent'
                            : s.status === 'done'
                              ? 'bg-surface2'
                              : s.status === 'skipped'
                                ? 'opacity-40'
                                : 'border border-dashed border-outline'
                        }`}
                        aria-label={`${s.status === 'done' ? 'Edit logged' : 'Go to'} set ${j + 1}`}
                      >
                        <span className={`block text-[10px] ${here ? 'text-accent' : 'text-muted'}`}>
                          Set {j + 1}
                        </span>
                        <span
                          className={`mt-1 block text-[13px] font-semibold tabular-nums ${s.status === 'todo' && !here ? 'text-faint' : 'text-ink'}`}
                        >
                          {e.type === 'time'
                            ? `${s.sec}s`
                            : e.weighted && loadReady(e, s)
                              ? `${s.reps} × ${fmtNum(s.weight)}`
                              : `${s.reps} reps`}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

// The player keeps only the current exercise visible. Other actions live here.
function More({
  open,
  onClose,
  session,
  update,
  onPlan,
  onForm,
  onAdd,
  onReplace,
  onShorten,
  onPlace,
  onLog,
  onFinish,
  onDiscard,
  onWorkingWeight,
  canFinish,
}) {
  const { state, dispatch } = useApp()
  const [panel, setPanel] = useState('main')
  const [skipping, setSkipping] = useState(false)
  const close = () => {
    setPanel('main')
    onClose()
  }
  const cur = currentSet(session)
  const ex = cur?.ex
  const best = ex ? bestLifts(state.workouts, ex.exId) : null
  const hasDone = ex?.sets.some((s) => s.status === 'done')
  const t = totals(session.exercises)
  return (
    <>
      <Modal
        open={open}
        onClose={close}
        title={panel === 'main' ? 'Workout' : 'More'}
        bodyKey={panel}
        footer={
          <button
            className="btn-primary h-12 w-full"
            onClick={() => (panel === 'main' ? close() : setPanel('main'))}
          >
            {panel === 'main' ? 'Done' : 'Back'}
          </button>
        }
      >
        {panel === 'main' ? (
          <div className="mt-3 divide-y divide-line">
            <MenuRow label="All exercises" onClick={onPlan} />
            {ex && <MenuRow label="How to do it" onClick={onForm} />}
            {ex && session.phase !== 'prepared' && <MenuRow label="Swap exercise" onClick={onReplace} />}
            <MenuRow label="Add exercise" onClick={onAdd} />
            <details className="py-1">
              <summary className="min-h-12 cursor-pointer py-3 text-[15px] font-semibold">Sounds</summary>
              <div className="flex flex-wrap gap-2 pb-3">
                {[
                  ['Off', false],
                  ['On', true],
                ].map(([label, sound]) => (
                  <button
                    key={label}
                    className={`chip ${state.settings.workout.sound === sound ? 'chip-active' : 'bg-surface2'}`}
                    aria-pressed={state.settings.workout.sound === sound}
                    onClick={() =>
                      dispatch({
                        type: 'UPDATE_SETTINGS',
                        patch: { workout: { ...state.settings.workout, sound } },
                      })
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </details>
            <details className="py-1">
              <summary className="min-h-12 cursor-pointer py-3 text-[15px] font-semibold">
                + and − buttons
              </summary>
              <div className="flex flex-wrap gap-2 pb-2">
                {[
                  ['Off', 'simple'],
                  ['On', 'advanced'],
                ].map(([label, value]) => {
                  const on = (state.settings.workout.weightControls || 'simple') === value
                  return (
                    <button
                      key={value}
                      className={`chip ${on ? 'chip-active' : 'bg-surface2'}`}
                      aria-pressed={on}
                      onClick={() =>
                        dispatch({
                          type: 'UPDATE_SETTINGS',
                          patch: { workout: { ...state.settings.workout, weightControls: value } },
                        })
                      }
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </details>
            {session.phase !== 'prepared' &&
              (canFinish ? (
                <MenuRow label="Finish" onClick={onFinish} />
              ) : (
                <MenuRow label="End workout" onClick={onDiscard} />
              ))}
            {!['sport', 'manual'].includes(session.kind) && <MenuRow label="Less time" onClick={onShorten} />}
            {!['sport', 'manual'].includes(session.kind) && (
              <MenuRow label="Somewhere else" onClick={onPlace} />
            )}
            {ex && session.phase !== 'prepared' && (
              <MenuRow
                label="Skip exercise"
                onClick={() => {
                  onClose()
                  setSkipping(true)
                }}
              />
            )}
            <MenuRow label="More" onClick={() => setPanel('controls')} />
          </div>
        ) : (
          <>
            <div className="mt-3 divide-y divide-line">
              {ex && (
                <MenuRow
                  label="Add a set"
                  onClick={() => {
                    update((s, n) =>
                      ['between', 'done'].includes(s.phase) ? keepGoing(addSet(s), n) : addSet(s),
                    )
                    close()
                  }}
                />
              )}
              <MenuRow label="Add exercise" onClick={onAdd} />
              {ex && !hasDone && session.exercises.length > 1 && (
                <MenuRow
                  label="Remove exercise"
                  onClick={() => {
                    update((s) => removeExercise(s, session.cursor.ex))
                    close()
                  }}
                />
              )}
              {ex?.type === 'time' &&
                session.phase === 'work' &&
                !session.pausedAt &&
                !session.phaseEndsAt && <MenuRow label="Log without the timer" onClick={onLog} />}
              {ex && exerciseMode(ex, state.customExercises) && (
                <MenuRow
                  label="Set my weight"
                  onClick={() => {
                    close()
                    onWorkingWeight()
                  }}
                />
              )}
            </div>
            <details className="mt-3 rounded-tuck bg-surface2 px-4">
              <summary className="cursor-pointer py-4 text-[14px] font-semibold">Stats</summary>
              {ex && (
                <>
                  <InfoRow
                    label="Last time"
                    value={
                      ex.last
                        ? `${describeSets({ ...ex, sets: ex.last.sets }, session.unit)} · ${MONTHS[fromKey(ex.last.date).getMonth()]} ${fromKey(ex.last.date).getDate()}`
                        : 'First time'
                    }
                  />
                  <InfoRow
                    label="Best"
                    value={
                      !best || !(best.weight || best.reps || best.sec)
                        ? 'No best yet'
                        : ex.type === 'time'
                          ? `${best.sec}s`
                          : ex.weighted
                            ? `${fmtNum(best.weight)} ${session.unit}`
                            : `${best.reps} reps`
                    }
                  />
                  <InfoRow label="Rest" value={`${ex.restSec}s`} />
                  {open && panel !== 'main' && <StrengthFacts ex={ex} unit={session.unit} now={Date.now()} />}
                </>
              )}
              <InfoRow label="Sets" value={String(t.sets)} />
              <InfoRow label="Weight moved" value={`${fmtNum(t.volume)} ${session.unit}`} />
              <InfoRow label="Time" value={fmtClock(elapsedMs(session))} />
            </details>
            <button className="btn-danger-ghost mt-4 min-h-11 w-full" onClick={onDiscard}>
              Discard workout
            </button>
          </>
        )}
      </Modal>
      <Modal open={skipping} onClose={() => setSkipping(false)} title="Why skip it?">
        <div className="mt-3 divide-y divide-line">
          {SKIP_REASONS.map(([value, label]) => (
            <MenuRow
              key={value}
              label={label}
              onClick={() => {
                update((s, n) => skipExercise(s, n, value))
                setSkipping(false)
              }}
            />
          ))}
        </div>
      </Modal>
    </>
  )
}

function MenuRow({ label, detail, onClick }) {
  return (
    <button onClick={onClick} className="flex min-h-14 w-full items-center gap-3 py-4 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{label}</span>
        {detail && <span className="mt-1 block text-[12px] text-muted">{detail}</span>}
      </span>
      <Icon name="chevronRight" size={16} className="shrink-0 text-faint" />
    </button>
  )
}

function EditSet({ exercise, set, unit, loads = [], focusField, onSave, onClose }) {
  const [reps, setReps] = useState(String(set.reps ?? ''))
  const [sec, setSec] = useState(String(set.sec ?? ''))
  const [weight, setWeight] = useState(String(set.weight ?? ''))
  const [setKind, setSetKind] = useState(set.kind || 'work')
  // Choices estimated from related exercises win over the generic defaults.
  const choices = !loadReady(exercise, set)
    ? exercise.startChoices?.length
      ? exercise.startChoices
      : startingLoadChoices(exercise.exId, unit, loads)
    : []
  const patch = setEntryPatch(exercise, { reps, sec, weight }, setKind)
  // Sits right under the weight it sets, so it never reads as rep counts.
  const weightField = exercise.type !== 'time' && exercise.weighted
  const choiceGrid = (className = '') =>
    choices.length > 0 && (
      <div className={`grid grid-cols-4 gap-2 ${className}`} role="group" aria-label="Starting weight choices">
        {choices.map((v) => (
          <button
            key={v}
            aria-pressed={Number(weight) === v}
            className={`chip min-h-11 justify-center ${Number(weight) === v ? 'chip-active' : 'bg-surface2'}`}
            onClick={() => setWeight(String(v))}
          >
            {fmtNum(v)}
            <span className="ml-1 text-[12px] font-normal">{unit}</span>
          </button>
        ))}
      </div>
    )
  const weightLabel =`${metaOf(exercise.exId)?.load === 'assist' ? 'Assistance' : 'Weight'} · ${unit}${metaOf(exercise.exId)?.load === 'hand' ? ' / hand' : ''}`
  const loadInfo =
    metaOf(exercise.exId)?.load === 'assist'
      ? 'The number on the machine. More makes it easier.'
      : metaOf(exercise.exId)?.load === 'hand'
        ? 'The weight of one dumbbell.'
        : loadKind(exercise.exId) === 'barbell'
          ? 'The bar and the plates together.'
          : null
  return (
    <Modal
      open
      onClose={onClose}
      title="Change set"
      subtitle={exercise.name}
      footer={
        <button className="btn-primary h-12 w-full" disabled={!patch} onClick={() => patch && onSave(patch)}>
          Save
        </button>
      }
    >
      <div className="mt-3 space-y-3">
        {exercise.type === 'time' ? (
          <SetNumberField
            label="Seconds"
            value={sec}
            onChange={setSec}
            focus={focusField === 'sec'}
            stepTo={(v, d) => Math.max(1, Math.round(v + d * 5))}
          />
        ) : (
          <>
            {weightField && (
              <SetNumberField
                label={weightLabel}
                value={weight}
                decimal
                onChange={setWeight}
                focus={focusField === 'weight'}
                info={loadInfo}
                stepTo={(v, d) => stepLoad(v, d, WEIGHT_STEP[unit] || 5, loads)}
              />
            )}
            {weightField && choiceGrid()}
            <SetNumberField
              label={exercise.unilateral ? 'Reps per side' : 'Reps'}
              value={reps}
              onChange={setReps}
              focus={focusField === 'reps'}
              stepTo={(v, d) => Math.max(1, Math.round(v + d))}
            />
          </>
        )}
      </div>
      {!weightField && choiceGrid('mt-4')}
      {loadKind(exercise.exId) === 'barbell' && (
        <PlateLine weight={Number(weight)} unit={unit} className="mt-3" />
      )}
      <div className="mt-4 flex min-h-11 items-center justify-between">
        <span className="text-[14px] font-semibold">Set type</span>
        <WorkoutInfo title="Set type">Warm-up sets don’t count toward your records.</WorkoutInfo>
      </div>
      <div className="segmented" role="radiogroup" aria-label="Set type">
        {[
          ['work', 'Real set'],
          ['warmup', 'Warm-up'],
        ].map(([value, label]) => (
          <button
            key={value}
            role="radio"
            aria-checked={setKind === value}
            className={`segment ${setKind === value ? 'segment-active' : ''}`}
            onClick={() => setSetKind(value)}
          >
            {label}
          </button>
        ))}
      </div>
    </Modal>
  )
}
// "45 lb bar + 25 + 10 each side": no mental maths between sets.
function PlateLine({ weight, unit, className = '' }) {
  const load = plateBreakdown(weight, unit)
  if (!load) return null
  return (
    <p className={`text-center text-[13px] text-muted ${className}`}>
      {load.plates.length
        ? `${load.bar} ${unit} bar + ${load.plates.map(fmtNum).join(' + ')} each side`
        : `Just the ${load.bar} ${unit} bar`}
      {!load.exact && ' · nearest with standard plates'}
    </p>
  )
}

function InfoRow({ label, value }) {
  return (
    <div className="row-line flex items-center justify-between gap-3 py-3">
      <span className="text-[14px] text-muted">{label}</span>
      <span className="text-right text-[14px] font-medium text-ink">{value}</span>
    </div>
  )
}
