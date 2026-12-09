// App shell: four tabs (Home, Train, Progress, You), plus the active workout,
// which keeps running above whichever tab is open.

import { Suspense, useEffect, useRef, useState } from 'react'
import BootSkeleton from './components/Skeleton.jsx'
import Home from './pages/Home.jsx'
import WorkoutHost, { WORKOUT_SCREENS } from './components/workout/WorkoutHost.jsx'
import preloadable, { preloadScreens } from './components/preloadable.jsx'
import { useApp } from './store/AppContext.jsx'
import ToastHost from './components/Toast.jsx'
import Icon from './components/Icon.jsx'
import { displayOf } from './lib/preferences.js'
import { lookOf } from './lib/look.js'
import { ONBOARDING_VERSION } from './lib/onboarding.js'
import { photoDraft } from './lib/photo-draft.js'
import WorkoutSwitchDialog from './components/workout/WorkoutSwitchDialog.jsx'
import { endForSwitch } from './lib/workout-switch.js'
import { feel } from './lib/coach.js'
import { firstSessionAchievement } from './lib/milestones.js'
import { isNativeApp, nativeRequest } from './lib/native.js'
import { storeBuild } from './lib/subscription.js'
import { isAdult, isAgeBlocked } from './lib/ai-privacy.js'
import AgeBlocked from './components/AgeBlocked.jsx'

// Home is in the first download; everything else follows in the background
// once it has drawn, so the app opens sooner and later screens still open at once.
const Train = preloadable(() => import('./pages/Train.jsx'))
const Progress = preloadable(() => import('./pages/Progress.jsx'))
const You = preloadable(() => import('./pages/You.jsx'))
const SessionSetup = preloadable(() => import('./components/training/SessionSetup.jsx'))
const TrainingProfile = preloadable(() => import('./components/training/TrainingProfile.jsx'))
const PhotoCheckins = preloadable(() => import('./components/training/PhotoCheckins.jsx'))
const PersonalSettings = preloadable(() => import('./components/training/PersonalSettings.jsx'))
const TrainingEvents = preloadable(() => import('./components/training/TrainingEvents.jsx'))
const SubscriptionGate = preloadable(() => import('./components/SubscriptionGate.jsx'))
// Roughly in the order they are usually needed after Home.
const LATER_SCREENS = [
  SessionSetup,
  ...WORKOUT_SCREENS,
  Train,
  Progress,
  You,
  PersonalSettings,
  TrainingEvents,
  PhotoCheckins,
  TrainingProfile,
]

// Quiet, consistent touch feedback: a selection tick on choices and toggles,
// a light tap on primary actions. Follows the Haptics setting.
function useTapHaptics(prefs) {
  const latest = useRef(prefs)
  useEffect(() => {
    latest.current = prefs
  }, [prefs])
  useEffect(() => {
    const onClick = (event) => {
      const target = event.target instanceof Element ? event.target : null
      const control = target?.closest('button, [role="button"], [role="radio"], [role="switch"], input')
      if (!control || control.disabled || control.getAttribute('aria-disabled') === 'true') return
      if (control.matches('.btn-primary')) feel(latest.current, 'light')
      else if (
        control.matches('[aria-pressed], [role="radio"], [role="switch"], [aria-checked], input[type="checkbox"]')
      )
        feel(latest.current, 'selection')
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
}

// Follows the Appearance setting; "system" tracks the device and updates live.
function useTheme(preference = 'system') {
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = preference === 'dark' || (preference !== 'light' && media.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().split(/\s+/)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `rgb(${bg.join(',')})`)
      // The iPhone app colours the status bar and home indicator areas to match.
      if (isNativeApp()) void nativeRequest('appearance.set', { dark }).catch(() => {})
      try {
        localStorage.setItem('tally:theme', preference)
      } catch {
        // Only a first-paint hint; the saved setting is the source of truth.
      }
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [preference])
}

const TABS = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'train', label: 'Train', icon: 'train' },
  { id: 'progress', label: 'Progress', icon: 'trend' },
  { id: 'you', label: 'You', icon: 'you' },
]

export default function App() {
  const { state, dispatch, toast, today } = useApp()
  const [tab, setTab] = useState('home')
  const [setup, setSetup] = useState(null)
  const [pendingWorkout, setPendingWorkout] = useState(null)
  const onboardingPending =
    !state.settings.training.completed ||
    (state.settings.training.onboardingVersion || 0) < ONBOARDING_VERSION
  const [profileOpen, setProfileOpen] = useState(onboardingPending)
  const [progressPart, setProgressPart] = useState('lifts')
  const [eventsOpen, setEventsOpen] = useState(null)
  const [photosOpen, setPhotosOpen] = useState(false)
  const [photoId, setPhotoId] = useState(null)
  const [personalOpen, setPersonalOpen] = useState(false)
  const display = displayOf(state)
  // Sheets rendered through a portal must inherit the same access preferences.
  useEffect(() => {
    document.documentElement.classList.toggle('tally-large-text', display.largeText)
    document.documentElement.classList.toggle('tally-reduce-motion', display.reducedMotion)
    return () => document.documentElement.classList.remove('tally-large-text', 'tally-reduce-motion')
  }, [display.largeText, display.reducedMotion])
  // Their colors and lettering, everywhere except the first-run setup.
  const look = lookOf(state.settings)
  const firstRun = profileOpen === true && onboardingPending
  useEffect(() => {
    const root = document.documentElement.dataset
    if (firstRun) return undefined
    root.look = look.color
    root.letters = look.letters
    root.tone = look.tone
    root.energy = look.energy
    root.play = look.play
    return () => {
      delete root.look
      delete root.letters
      delete root.tone
      delete root.energy
      delete root.play
    }
  }, [firstRun, look.color, look.letters, look.tone, look.energy, look.play])
  // Reopen the player after a reload if a workout was in progress.
  const [playerOpen, setPlayerOpen] = useState(() => Boolean(state.activeWorkout))

  useTheme(state.settings.theme)
  useTapHaptics(state.settings.workout)
  useEffect(() => preloadScreens(LATER_SCREENS), [])
  // Erasing all data returns to first-run setup.
  const needsSetup = !state.settings.training.completed
  useEffect(() => {
    if (needsSetup) setProfileOpen(true)
  }, [needsSetup])

  // Each tab keeps its scroll position; tapping the current tab returns to its top.
  const scrollByTab = useRef({})
  const go = (id, part) => {
    if (id === 'progress' && part) setProgressPart(part)
    if (id === tab) {
      window.scrollTo({ top: 0, behavior: display.reducedMotion ? 'auto' : 'smooth' })
      return
    }
    scrollByTab.current[tab] = window.scrollY
    setTab(id)
    requestAnimationFrame(() => window.scrollTo(0, scrollByTab.current[id] || 0))
  }
  const resetTesting = (stage) => {
    if (!['onboarding', 'after-onboarding'].includes(stage)) return
    void photoDraft('clear').catch(() => {})
    dispatch({ type: 'RESET_TESTING', stage })
    setSetup(null)
    setPendingWorkout(null)
    setPlayerOpen(false)
    setPhotosOpen(false)
    setProfileOpen(stage === 'onboarding')
    scrollByTab.current = {}
    setTab('home')
    window.scrollTo(0, 0)
    toast(
      stage === 'onboarding' ? 'Fresh start at onboarding' : 'Fresh dashboard · training preferences kept',
      'info',
    )
  }
  const nav = {
    go,
    openPlayer: () => setPlayerOpen(true),
    confirmWorkoutChange: (continueWith) => {
      if (state.activeWorkout) setPendingWorkout({ continueWith, sessionId: state.activeWorkout.id })
      else continueWith()
    },
    prepareWorkout: (routine) => {
      if (state.activeWorkout)
        setPendingWorkout({ continueWith: () => setSetup(routine), sessionId: state.activeWorkout.id })
      else setSetup(routine)
    },
    // A group name opens one answer to edit; anything else (a click event) opens the plan.
    openProfile: (group) => setProfileOpen(typeof group === 'string' ? group : true),
    openCheckins: (id) => {
      if (!isAdult(state.settings.training)) return
      setPhotoId(typeof id === 'string' ? id : null)
      setPhotosOpen(true)
    },
    openPersonal: (panel) => setPersonalOpen(panel === 'places' ? panel : true),
    openEvents: (initial = 'list') => setEventsOpen(initial),
    openSportSchedule: () => setEventsOpen('list'),
    resetTesting,
  }

  if (isAgeBlocked(state.settings.training)) return <AgeBlocked />

  return (
    <div
      className={`min-h-full bg-bg text-ink ${display.largeText ? 'tally-large-text' : ''} ${display.reducedMotion ? 'tally-reduce-motion' : ''}`}
    >
      <div className="mx-auto flex min-h-full max-w-xl flex-col">
        <main
          className={`flex-1 px-[22px] pt-[max(env(safe-area-inset-top),20px)] ${state.activeWorkout && tab !== 'home' ? 'pb-44' : 'pb-28'}`}
        >
          {tab === 'home' && <Home nav={nav} />}
          {/* Only a tab tapped before it has downloaded waits here, blank. */}
          <Suspense fallback={null}>
            {tab === 'train' && <Train nav={nav} />}
            {tab === 'progress' && <Progress nav={nav} part={progressPart} setPart={setProgressPart} />}
            {tab === 'you' && <You nav={nav} />}
          </Suspense>
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 pb-safe backdrop-blur">
          <div className="mx-auto grid max-w-xl grid-cols-4 px-3 pb-3 pt-2.5">
            {TABS.map((t) => {
              const on = tab === t.id
              return (
                <button
                  key={t.id}
                  onClick={() => go(t.id)}
                  aria-current={on ? 'page' : undefined}
                  className={`flex min-h-14 flex-col items-center justify-center gap-[5px] text-[12px] transition-colors ${on ? 'font-semibold text-accent' : 'font-medium text-muted'}`}
                >
                  <Icon name={t.icon} size={24} strokeWidth={1.8} />
                  {t.label}
                </button>
              )
            })}
          </div>
        </nav>

        <WorkoutHost open={playerOpen} setOpen={setPlayerOpen} showMiniBar={tab !== 'home'} />
        {/* Checks quietly: nothing shows unless a subscription has ended. */}
        {storeBuild() && state.settings.training.completed && (
          <Suspense fallback={null}>
            <SubscriptionGate />
          </Suspense>
        )}
        <Suspense fallback={<div className="fixed inset-0 z-40 overflow-hidden bg-bg"><BootSkeleton /></div>}>
        {setup && (
          <SessionSetup
            routine={setup}
            onClose={() => setSetup(null)}
            onStart={() => {
              setSetup(null)
              setPlayerOpen(true)
            }}
          />
        )}
        {profileOpen && (
          <TrainingProfile
            initialGroup={typeof profileOpen === 'string' ? profileOpen : null}
            onClose={() => setProfileOpen(false)}
            onStart={() => setPlayerOpen(true)}
          />
        )}
        {eventsOpen && (
          <TrainingEvents
            initial={eventsOpen}
            onClose={() => setEventsOpen(null)}
            onPrepare={(event) => {
              setEventsOpen(null)
              setSetup(
                event.kind === 'occasion'
                  ? { kind: 'pump', event, items: [] }
                  : { kind: 'adaptive', event, items: [] },
              )
            }}
          />
        )}
        {photosOpen && isAdult(state.settings.training) && <PhotoCheckins initialId={photoId} onClose={() => setPhotosOpen(false)} />}
        {personalOpen && (
          <PersonalSettings
            showPlaces={personalOpen === 'places'}
            onSetup={() => {
              setPersonalOpen(false)
              setProfileOpen(true)
            }}
            onEvents={() => {
              setPersonalOpen(false)
              setEventsOpen('list')
            }}
            onClose={() => setPersonalOpen(false)}
          />
        )}
        </Suspense>
        {pendingWorkout && state.activeWorkout?.id === pendingWorkout.sessionId && (
          <WorkoutSwitchDialog
            session={state.activeWorkout}
            onKeep={() => {
              setPendingWorkout(null)
              setPlayerOpen(true)
            }}
            onEnd={() => {
              const record = endForSwitch(state.activeWorkout, state.workouts)
              dispatch(
                record
                  ? { type: 'FINISH_WORKOUT', workout: record }
                  : { type: 'SET_ACTIVE_WORKOUT', session: null },
              )
              // The first mark still counts when it was saved by switching.
              const first = record && firstSessionAchievement(state, record, today)
              if (first)
                dispatch({
                  type: 'UPDATE_SETTINGS',
                  patch: { milestones: { ...state.settings.milestones, firstSession: first.workoutId } },
                })
              setPlayerOpen(false)
              const continueWith = pendingWorkout.continueWith
              setPendingWorkout(null)
              continueWith()
            }}
          />
        )}
        <ToastHost />
      </div>
    </div>
  )
}
