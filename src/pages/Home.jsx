// Home: this week, today's workout, and the cards this person cares about.

import { useMemo, useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { buildDailyPlan, readinessOf, todayChoice } from '../lib/planner.js'
import { dailyPlanFor } from '../lib/plan-cache.js'
import { planSeconds } from '../lib/engine/session-time.js'
import { returnMessage, shortSessionRequest } from '../lib/flexible-training.js'
import { dayNote } from '../lib/presentation.js'
import { sessionStatus, setCounts } from '../lib/workout.js'
import { tallySessions } from '../lib/milestones.js'
import { placesOf } from '../lib/places.js'
import { ONBOARDING_VERSION } from '../lib/onboarding.js'
import { ONBOARDING_ART } from '../lib/onboarding-art.js'
import { BASELINE_MINUTES, baselineDue, baselineMoves } from '../lib/baseline.js'
import Icon from '../components/Icon.jsx'
import { TallyLogo } from '../components/Ink.jsx'
import Modal from '../components/Modal.jsx'
import AskAdjust from '../components/AskAdjust.jsx'
import AdjustSheet from '../components/AdjustSheet.jsx'
import HomeHero, { figureFor } from '../components/dash/HomeHero.jsx'
import HomeCards from '../components/dash/HomeCards.jsx'
import WeekMarks from '../components/dash/WeekMarks.jsx'
import useNewMarks from '../components/dash/useNewMarks.js'
import EventShortcut from '../components/training/EventShortcut.jsx'
import { BaselineNumbers, useStartBaseline } from '../components/baseline/BaselineEntry.jsx'
import useStartWorkout from '../components/workout/useStartWorkout.js'
import usePlanningTime, { lastRecordedAt } from '../components/training/usePlanningTime.js'

export default function Home({ nav }) {
  const { state, dispatch, today } = useApp()
  const now = usePlanningTime(lastRecordedAt(state.workouts))
  const { settings } = state
  const workouts = state.workouts.filter((w) => !w.sample && w.date <= today)
  const start = useStartWorkout(nav)
  const startBaseline = useStartBaseline(nav)
  const [sheet, setSheet] = useState(null) // 'today' | 'first' | 'numbers'
  const readiness = readinessOf(state, today)
  const active = state.activeWorkout
  // While a workout runs, every logged set changes state; today's plan isn't
  // shown then, so it isn't rebuilt on each tap either.
  const planning = active ? null : state
  const choice = todayChoice(state, today)
  const next = useMemo(
    () => (planning ? dailyPlanFor(planning, { today, now, ...todayChoice(planning, today) }) : null),
    [planning, today, now],
  )
  // Today-only answers live with today's check-in; the usual setup is untouched.
  const setToday = (patch) =>
    dispatch({ type: 'SET_READINESS', readiness: { ...readinessOf(state, today), ...patch, date: today } })
  const marks = tallySessions(workouts, today)
  const fresh = useNewMarks(marks.length, settings.workout)
  const doneToday = marks.filter((w) => w.date === today)
  const welcomeBack = returnMessage(workouts, today)
  const setupPending = settings.training.onboardingVersion !== ONBOARDING_VERSION
  // Someone new starts with a short session that finds their weights.
  const first = !setupPending && baselineDue(state, today)
  const tune = () => setSheet('today')

  const hero = () => {
    const art = figureFor(settings.training.goal)
    if (active) {
      const { done, total } = setCounts(active)
      const prepared = active.phase === 'prepared'
      return (
        <HomeHero
          title={active.name}
          detail={prepared ? null : sessionStatus(active)}
          progress={prepared || !total ? null : done / total}
          art={art}
          button={prepared ? 'Start' : 'Resume'}
          onButton={nav.openPlayer}
          onTune={() => setSheet('ask')}
          tuneLabel="Change this workout"
        />
      )
    }
    // Choosing rest is respected for the day; nothing is owed afterwards.
    if (readiness.rest === true)
      return (
        <HomeHero
          title="Rest day"
          art={ONBOARDING_ART.neutral}
          button="Train anyway"
          onButton={() => setToday({ rest: false })}
        />
      )
    // Trained today: say so, rather than offering the next session as if
    // nothing happened. Another one is still a tap away.
    if (doneToday.length) {
      const minutes = Math.round(doneToday.reduce((n, w) => n + (Number(w.durationSec) || 0), 0) / 60)
      return (
        <HomeHero
          title="Done for today"
          detail={minutes > 0 ? `${minutes} min` : null}
          note={doneToday.length === 1 ? doneToday[0].name : `${doneToday.length} workouts`}
          art={ONBOARDING_ART.neutral}
          button="Train again"
          onButton={() => start(next)}
        />
      )
    }
    if (first)
      return (
        <HomeHero
          title="Your first workout"
          detail={`${BASELINE_MINUTES} min`}
          art={art}
          button="Start"
          disabled={!baselineMoves(state, { today }).moves.length}
          onButton={startBaseline}
          onTune={() => setSheet('first')}
          tuneLabel="More choices"
        />
      )
    const minutes = Math.max(1, Math.round((next.estimatedSeconds ?? planSeconds(next.items)) / 60))
    return (
      <HomeHero
        title={next.name}
        detail={next.items.length ? `${minutes} min` : null}
        note={dayNote(next)}
        art={readiness.unwell || next.kind === 'recovery' ? ONBOARDING_ART.neutral : art}
        button="Start"
        onButton={() => start(next)}
        onTune={tune}
      />
    )
  }

  return (
    <div className="home animate-fade-in">
      <header className="flex min-h-11 items-center justify-between gap-3">
        <TallyLogo width={38} />
        <button onClick={() => nav.go('you')} className="home-me" aria-label="You">
          {settings.name ? [...settings.name.trim()][0]?.toUpperCase() : <Icon name="user" size={21} />}
        </button>
      </header>
      <h1 className="sr-only">Home</h1>
      <WeekMarks state={state} today={today} fresh={fresh} />
      {hero()}
      {!active && !readiness.rest && welcomeBack && (
        <button className="home-row is-dark" onClick={() => start(shortSessionRequest())}>
          Ease back in
          <span>10 min</span>
        </button>
      )}
      {setupPending && (
        <button className="home-row" onClick={nav.openProfile}>
          Finish your setup
          <Icon name="chevronRight" size={18} />
        </button>
      )}
      <EventShortcut state={state} today={today} now={now} nav={nav} hideEmpty />
      <HomeCards
        today={today}
        now={now}
        nav={nav}
        start={start}
        onTune={active || first ? () => nav.openPersonal() : tune}
      />

      {next && (
        <AdjustSheet
          open={sheet === 'today'}
          onClose={() => setSheet(null)}
          plan={next}
          minutes={choice.minutes || (settings.training.flexibleTime ? null : settings.training.minutes)}
          location={choice.location || settings.training.location}
          places={placesOf(settings.training)}
          readiness={readiness}
          onChange={setToday}
          onMovement={
            next.kind !== 'recovery' && next.alternatives?.some((a) => a.kind === 'movement')
              ? () => start(buildDailyPlan(state, { today, now, ...choice, mode: 'movement' }))
              : null
          }
          nav={nav}
        />
      )}
      <Modal open={sheet === 'first'} onClose={() => setSheet(null)} title="Your first workout">
        <div className="dash-rows mb-2 mt-3 !bg-surface2">
          <button onClick={() => setSheet('numbers')}>I know my weights</button>
          <button
            onClick={() => {
              setSheet(null)
              dispatch({
                type: 'UPDATE_SETTINGS',
                patch: {
                  training: { ...settings.training, baseline: { status: 'skipped', at: Date.now() } },
                },
              })
            }}
          >
            Skip this
          </button>
        </div>
      </Modal>
      <Modal open={sheet === 'ask'} onClose={() => setSheet(null)} title="Change this workout">
        <div className="pb-3 pt-2">
          <AskAdjust nav={nav} plan={null} />
        </div>
      </Modal>
      {sheet === 'numbers' && <BaselineNumbers onClose={() => setSheet(null)} />}
    </div>
  )
}
