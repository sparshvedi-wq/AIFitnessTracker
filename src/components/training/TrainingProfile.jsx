import './onboarding.css'
import { physiqueOptions, physiqueChoice } from '../../lib/physique-preferences.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import Modal from '../Modal.jsx'
import ConfirmDialog from '../ConfirmDialog.jsx'
import useDialogAccessibility from '../useDialogAccessibility.js'
import Icon from '../Icon.jsx'
import { useApp } from '../../store/AppContext.jsx'
import { profileOf, buildDailyPlan, todayChoice } from '../../lib/planner.js'
import { buildSession, prepareSession } from '../../lib/workout.js'
import { unlockAudio } from '../../lib/coach.js'
import { loadsAt } from '../../lib/preferences.js'
import { SPORTS } from '../../lib/sports.js'
import {
  ONBOARDING_VERSION,
  onboardingSteps,
  beforeAgeConfirmation,
  nextOnboardingStep,
  onboardingStage,
  chapterFills,
  chapterRecap,
  restoredOnboardingResponse,
  editableStep,
  PAYWALL_STEPS,
  TRIAL_INTRO_STEPS,
} from '../../lib/onboarding.js'
import { CTA_WAIT, isStoryStep, OWN_CTA_STEPS } from '../../lib/onboarding-story.js'
import OnboardingStory from './OnboardingStory.jsx'
import { INTRO_CTA, INTRO_SLIDES } from './OnboardingIntro.jsx'
import { reducedMotion } from './story-kit.jsx'
// After the story styles, so Paper wins where both style the same thing.
import './onboarding-paper.css'
import { baselineDue, buildBaselineSession, preferShortFirstSession } from '../../lib/baseline.js'
import { startingSessionPreview } from '../../lib/onboarding-story.js'
import { SETTINGS_AGE_OPTIONS, ageProfile, isAdult, isTeen, checkAgeChoice } from '../../lib/ai-privacy.js'
import { HEALTH_NOTICE, InfoButton } from '../AppInformation.jsx'
import {
  initialBaselineMetric,
  manualEntryOf,
  readManualBaseline,
} from '../../lib/starting-profile.js'
import { SetupHeader, SetupRecap } from './SetupVisuals.jsx'
import { ArtOptions, QuestionHead, StoryOptions } from './OnboardingQuestions.jsx'
import InkOnboarding from './InkOnboarding.jsx'
import { firstRunStep } from '../../lib/onboarding-ink.js'
import { STORY_VERSION } from '../../lib/ending.js'
import { ONBOARDING_BARRIERS, toggleOnboardingBarrier } from '../../lib/onboarding-demo.js'
import { EXPERIENCE_OPTIONS, TIME_OPTIONS, VARIETY_OPTIONS } from '../../lib/onboarding-questions.js'
import { onboardingScene } from '../../lib/onboarding-art.js'
import BodyAreaPicker from './BodyAreaPicker.jsx'
import EnvironmentFields from './EnvironmentFields.jsx'
import { placesOf, resolvePlace, updatePlace } from '../../lib/places.js'
import MovementFields from './MovementFields.jsx'
import ManualBaselineFields from './ManualBaselineFields.jsx'
import PhotoCheckins from './PhotoCheckins.jsx'
import { photoDraft } from '../../lib/photo-draft.js'
import { uid } from '../../lib/id.js'
import { capsuleOpensOn } from '../../lib/capsule.js'
import { Choice, Field } from './Fields.jsx'
import { hasTrainingTarget } from '../../lib/preferences.js'
import { experienceSuggestion } from '../../lib/strength/index.js'
import { paywallOn } from '../../lib/subscription.js'
export { Choice, Field } from './Fields.jsx'

const TITLES = {
  welcome: 'Welcome to Tally',
  reason: 'What brought you here?',
  'reason-demo': 'How Tally helps',
  'starting-weights': 'Your starting weights',
  goal: 'What’s your main goal?',
  physique: 'What would you like to build toward?',
  experience: 'How familiar is training?',
  barriers: 'What gets in the way?',
  'photo-choice': 'How would you like to start?',
  variety: 'What keeps training interesting?',
  about: 'What should we call you?',
  gender: 'How do you describe yourself?',
  age: 'Which age group?',
  sports: 'Do you play a sport?',
  'sport-choice': 'Which sports?',
  priority: 'What comes first?',
  location: 'Where do you usually train?',
  home: 'Do you also train at home?',
  equipment: 'What’s at home?',
  'home-loads': 'Which dumbbells are at home?',
  'home-kettlebells': 'Which kettlebells are at home?',
  'home-barbell': 'How heavy can your barbell go?',
  movement: 'What works in your space?',
  time: 'How much time usually works?',
  rhythm: 'How often can you train?',
  problem: 'Ever had a plan fall apart?',
  'solution-demo': 'Plans break. Yours bends.',
  'year-demo': 'Your year in sessions',
  'fix-demo': 'Here’s the fix',
  'squeeze-demo': 'Squeeze a session',
  'midworkout-demo': 'Running late',
  'rollover-demo': 'Where cut moves go',
  'feel-demo': 'Weights from a tap',
  'tally-demo': 'Your first tally',
  'path-demo': 'Your first month',
  fallout: 'What happens next?',
  'loop-demo': 'The restart loop',
  'barrier-unsure-demo': 'Exercise guides',
  'barrier-enjoyment-demo': 'Swap a move',
  'recent-demo': 'Recovery between sessions',
  'photo-demo': 'Starting photos',
  'proof-demo': 'Why a time helps',
  pledge: 'When’s your first workout?',
  'value-demo': 'What Tally costs',
  'ready-demo': 'Your plan is ready',
  paywall: 'Start your plan free',
  'paywall-reminder': 'Trial reminder',
  'paywall-plans': 'Choose a plan',
  comfort: 'Any areas to avoid?',
  photos: 'Your starting photos',
  manual: 'Your details',
  review: 'Your plan',
  offer: 'Keep this plan going',
  'goal-demo': 'Your goal in action',
  'why-demo': 'Why most plans don’t last',
  'building-demo': 'Building your plan',
  'barrier-demo': 'Your training, adapted',
  'sport-demo': 'Your sport warm-up',
  'equipment-demo': 'Train in different places',
  'time-demo': 'Training that fits your time',
  'consistency-demo': 'Small sessions add up',
  'planning-demo': 'Less time choosing workouts',
  'recovery-demo': 'Training with how you feel',
}
const HINTS = {
  'home-loads': 'Weight of one dumbbell. Leave empty if you’re not sure.',
}
// What the main button says where "Continue" would undersell the moment.
// Plain labels: "Continue" everywhere except where the button does something
// more specific.
const NEXT_LABEL = {
  'building-demo': 'Continue',
  'ready-demo': import.meta.env.DEV ? 'Unlock my plan' : 'Start training',
}
// The main button's motion on a few story screens.
const CTA_MOTION = { 'ready-demo': 'story-cta--shine' }
const LOCATION_SCENE = { gym: 'gym', home: 'equipment', 'on-the-go': 'movement' }
const PLACE_DETAIL = { gym: 'Full kit', home: 'Your own kit', 'on-the-go': 'No kit' }
const timePatch = (minutes) => (minutes === 'flexible' ? { flexibleTime: true } : { minutes, flexibleTime: false })
const placePatch = (location) => ({ location, ...(location === 'home' ? { hasHomeSetup: true } : {}) })
const DEV = import.meta.env.DEV
// The paywall: the App Store build, and development as a preview.
const ONBOARDING_OPTIONS = {
  get previewPaywall() {
    return paywallOn()
  },
}
// `initialGroup` opens a returning person straight at one answer to edit
// (a row on You), instead of the plan review.
export default function TrainingProfile({ onClose, onStart, initialGroup = null }) {
  const { state, dispatch, toast, today, saveCheckin } = useApp()
  const returning =
    state.settings.training.completed && state.settings.training.onboardingVersion === ONBOARDING_VERSION
  // One answer opened from You: change it, save it, and nothing else. Closing
  // without saving keeps the plan as it was.
  const single = Boolean(returning && initialGroup)
  // Only the first run keeps a draft to resume. An edit after setup always
  // starts from the saved plan: a draft left by an earlier edit could hold
  // answers that were changed since (a place saved in Training), and saving
  // it would quietly put the old ones back.
  const draft = returning ? null : state.settings.training.onboardingDraft
  const [p, setP] = useState(() => {
    const profile = { baselineMode: 'none', ...profileOf(state), ...draft?.profile }
    return !returning && profile.story?.version !== STORY_VERSION ? { ...profile, story: undefined } : profile
  })
  const [name, setName] = useState(draft?.name ?? state.settings.name)
  const [weeklyGoal, setWeeklyGoal] = useState(draft?.weeklyGoal || state.settings.workout.weeklyGoal)
  const [goalMode, setGoalMode] = useState(
    draft?.goalMode || (hasTrainingTarget(state.settings) ? 'target' : 'flexible'),
  )
  // After enough consistent training, suggest the next level (never automatic).
  const suggestedLevel = returning
    ? experienceSuggestion({
        workouts: state.workouts,
        experience: state.settings.training.experience,
        today,
      })
    : null
  const [current, setCurrent] = useState(() => {
    const saved = draft?.step || (returning ? initialGroup || 'review' : 'welcome')
    const restored = firstRunStep(saved)
    const inEnding = restored.startsWith('end-') || PAYWALL_STEPS.includes(restored)
    // A draft left on the way to the paywall resumes there, never past it.
    if (!paywallOn() && (inEnding || ['value-demo', ...TRIAL_INTRO_STEPS].includes(saved))) {
      return !returning && !p.onboardingAgeConfirmed ? 'age' : returning ? 'review' : 'starting-weights'
    }
    if (returning) return saved
    const candidate = inEnding && !p.story ? 'end-why' : restored
    const ordered = onboardingSteps(p, ONBOARDING_OPTIONS)
    const target = ordered.includes(candidate) ? candidate : ordered.find((id) => onboardingStage(id).index >= onboardingStage(candidate).index)
    return beforeAgeConfirmation(target || 'welcome', ordered, p)
  })
  // Which way the last move went, so the next screen slides in from that side.
  const [slide, setSlide] = useState('fwd')
  // Which of the five welcome slides is showing.
  const [introSlide, setIntroSlide] = useState(0)
  const [responseFor, setResponseFor] = useState(() =>
    returning ? null : restoredOnboardingResponse(draft, p),
  )
  const [sportSearch, setSportSearch] = useState('')
  const [allSports, setAllSports] = useState(false)
  const [editingGroup, setEditingGroup] = useState(returning ? draft?.editingGroup || initialGroup || null : null)
  const [environmentValid, setEnvironmentValid] = useState(true)
  const [checkingAge, setCheckingAge] = useState(false)
  const [demoNow] = useState(Date.now)
  // Demo screens already watched, so going back never makes anyone wait again.
  const watched = useRef(new Set())
  const [readyKey, setReadyKey] = useState(null)
  const steps = onboardingSteps(p, ONBOARDING_OPTIONS).filter((s) => !editingGroup || editableStep(s))
  // Saved drafts from earlier versions of the flow resume at the nearest step.
  const migratedStep = !returning
    ? firstRunStep(current)
    : {
      commit: 'photo-demo',
      'why-demo': returning ? 'barriers' : 'variety',
      'squeeze-demo': 'midworkout-demo',
      'barrier-demo': steps.find((id) => id.startsWith('barrier-')) || 'variety',
      'planning-demo': 'comfort',
      'time-demo': 'recent-demo',
      'compress-demo': 'recent-demo',
      'consistency-demo': 'recent-demo',
      'rotation-demo': 'comfort',
      'warmup-time-demo': 'sport-demo',
      'warmup-energy-demo': 'sport-demo',
      'photo-purpose-demo': 'photo-demo',
      'photo-use-demo': 'photo-demo',
      'photo-privacy-demo': 'photo-demo',
      'barrier-time-demo': steps.find((id) => id.startsWith('barrier-')) || 'variety',
      'barrier-compress-demo': steps.find((id) => id.startsWith('barrier-')) || 'variety',
      'barrier-schedule-demo': steps.find((id) => id.startsWith('barrier-')) || 'variety',
      'barrier-starting-demo': steps.find((id) => id.startsWith('barrier-')) || 'variety',
      'barrier-form-demo': 'variety',
      offer: 'ready-demo',
      // Screens the first run no longer has (reason, demo and plan order changed).
      'rollover-demo': 'path-demo',
      'tally-demo': 'path-demo',
      'proof-demo': 'pledge',
      'recovery-demo': 'sports',
      ...(returning
        ? {}
        : {
            problem: 'reason',
            fallout: 'reason',
            'loop-demo': 'reason',
            barriers: 'variety',
            'fix-demo': 'variety',
            review: 'starting-weights',
          }),
      }[current] || current
  // A step this person's answers no longer include (a demo their reason already
  // showed, an older screen) resumes at the next one in the same part of setup,
  // never past an unconfirmed age.
  const resumeAt = () => {
    const at = onboardingStage(migratedStep).index
    const next = steps.find((s) => s !== 'welcome' && onboardingStage(s).index >= at)
    return next || (returning ? 'review' : 'welcome')
  }
  const resolvedStep = steps.includes(migratedStep) ? migratedStep : current ? resumeAt() : 'welcome'
  const step = returning ? resolvedStep : beforeAgeConfirmation(resolvedStep, steps, p)
  const index = steps.indexOf(step)
  const heading = useRef(null)
  // The first-run screens are one full-screen dialog: the app behind them is
  // inert and doesn't scroll. Photos open their own dialog in its place.
  const inkDialog = useRef(null)
  useDialogAccessibility(inkDialog, !returning && step !== 'photos', null)
  const recap = responseFor ? chapterRecap(responseFor, { ...p, goalMode, weeklyGoal, name }) : null
  const nextStep = nextOnboardingStep(step, p, editingGroup, ONBOARDING_OPTIONS)
  // Welcome carries the brand; every question after it shows the five chapters.
  const fills = ['welcome', 'goal', ...PAYWALL_STEPS].includes(step)
    ? null
    : editingGroup
      ? chapterFills('review', p, true)
      : chapterFills(step, p, Boolean(recap))
  // Someone new starts with the starting-point session (lib/baseline.js)
  // when it is due; the review says so, and lets them skip it.
  const startingSession = useMemo(() => {
    if (returning || !['review', 'starting-weights', 'paywall'].includes(step)) return null
    return startingSessionPreview(state, p, { today, now: demoNow })
  }, [returning, step, state, p, today, demoNow])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [step, responseFor])
  const latestTraining = useRef(state.settings.training)
  useEffect(() => {
    latestTraining.current = state.settings.training
  }, [state.settings.training])
  const committing = useRef(false)
  useEffect(() => {
    if (returning || committing.current) return
    const flush = () => {
      if (committing.current) return
      const onboardingDraft = {
        profile: { ...p, onboardingDraft: undefined },
        step: current,
        name,
        weeklyGoal,
        goalMode,
        editingGroup,
        responseFor,
      }
      dispatch({
        type: 'UPDATE_SETTINGS',
        patch: { training: { ...latestTraining.current, onboardingDraft } },
      })
    }
    const timer = setTimeout(flush, 400)
    const background = () => {
      if (document.hidden) flush()
    }
    document.addEventListener('visibilitychange', background)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', background)
    }
  }, [p, current, name, weeklyGoal, goalMode, editingGroup, responseFor, dispatch, returning])
  const set = (patch) => setP((prev) => ({ ...prev, ...patch }))
  // Save an answer and move on at once ("Not sure yet"), with the steps that
  // answer brings.
  const choose = (patch) => {
    const next = { ...p, ...patch }
    move(nextOnboardingStep(step, next, editingGroup, ONBOARDING_OPTIONS), next)
  }
  const pickAge = async (selected, band) => {
    setCheckingAge(true)
    try {
      const { ageGroup, limited } = await checkAgeChoice(selected)
      // Under 13 closes the app on this device. The answers so far stay put.
      if (ageGroup === 'under-13') {
        dispatch({
          type: 'UPDATE_SETTINGS',
          patch: { training: { ...latestTraining.current, ageGroup, onboardingAgeConfirmed: true, ageBlocked: true } },
        })
        return
      }
      const teenGoal = ageGroup !== '18+' && p.goal === 'Lose weight'
      // A different range means picking the exact age again. Only adults are asked.
      const adult = ageGroup === '18+' && (band || p.ageBand)
      const changed = ageGroup !== p.ageGroup || (adult && adult !== p.ageBand)
      set({
        ...ageProfile(p, ageGroup),
        ageBand: adult || undefined,
        exactAge: adult && !changed ? p.exactAge : undefined,
        ...(changed ? { story: undefined, targetEvent: undefined } : {}),
      })
      if (limited) toast('The age check couldn’t finish. You can keep training and retry in Training settings.', 'info')
      else if (teenGoal) toast('Under 18, plans focus on fitness, so your goal is now Feel fitter.')
    } finally {
      setCheckingAge(false)
    }
  }
  const toggle = (key, value) =>
    set({ [key]: p[key].includes(value) ? p[key].filter((v) => v !== value) : [...p[key], value] })
  const persist = (next = step, profile = p, group = editingGroup, responseStep = responseFor) =>
    !returning &&
    dispatch({
      type: 'UPDATE_SETTINGS',
      patch: {
        training: {
          ...state.settings.training,
          onboardingDraft: {
            profile: { ...profile, onboardingDraft: undefined },
            step: next,
            name,
            weeklyGoal,
            goalMode,
            editingGroup: group,
            responseFor: responseStep,
          },
        },
      },
    })
  // An edit after setup asks before dropping changes, like Training does.
  const [openedAs] = useState(() => JSON.stringify([p, name, weeklyGoal, goalMode]))
  const [leaving, setLeaving] = useState(false)
  const close = () => {
    if (returning && JSON.stringify([p, name, weeklyGoal, goalMode]) !== openedAs) {
      setLeaving(true)
      return
    }
    persist()
    onClose()
  }
  const leaveDialog = returning && (
    <ConfirmDialog
      open={leaving}
      title="Leave without saving?"
      message="Your changes will be lost."
      confirmLabel="Leave"
      onConfirm={onClose}
      onClose={() => setLeaving(false)}
    />
  )
  // Without a new profile, keep the latest one: a story screen may have just
  // saved an answer in the same tick (the pledge's hold).
  const move = (next, profile = null) => {
    if (single && next === 'review') {
      finish(null, false, profile || p)
      return
    }
    const to = steps.indexOf(next)
    setSlide(to !== -1 && to < index ? 'back' : 'fwd')
    setResponseFor(null)
    if (profile) setP(profile)
    setCurrent(next)
    persist(next, profile || p, next === 'review' ? null : editingGroup, null)
    if (next === 'review') setEditingGroup(null)
  }
  // The first time through, the plan is built on screen before it is shown.
  const afterBaseline = returning || editingGroup ? 'review' : 'ready-demo'
  const manualEntry = p.manualEntry || manualEntryOf(p.manualBaseline, state.settings.weightUnit)
  // Short sessions start with a normal workout that fits; anyone can choose
  // the longer starting-weights session instead.
  const skipStart = preferShortFirstSession(p)
  // The answer to "When's your first workout?": only "Right now" opens one.
  const startsNow = p.firstSession === 'now'
  const finish = (choice = null, startTraining = false, answers = p) => {
    if (!returning && !isAdult(answers) && !isTeen(answers)) {
      move('age')
      return
    }
    committing.current = true
    // What they told the ending before the paywall was only for that.
    const { onboardingDraft, manualEntry: unused, firstSessionMode: _mode, story: _story, picked: _picked, ...profile } = answers
    if (!returning && skipStart && !profile.baseline) profile.baseline = { status: 'skipped', at: Date.now() }
    // The plan they chose on the preview paywall, for when a store is connected.
    if (choice)
      profile.offerChoice = {
        plan: choice.plan,
        trial: Boolean(choice.trial),
        offer: Boolean(choice.offer),
        at: Date.now(),
      }
    const patch = {
      name: name.trim().slice(0, 60),
      training: {
        ...profile,
        completed: true,
        onboardingVersion: ONBOARDING_VERSION,
        onboardingDraft: undefined,
        ...(answers.ageGroup !== '18+' ? { weakerSide: '', sideTestConfirmed: false, confirmedFocus: [] } : {}),
      },
      workout: { ...state.settings.workout, weeklyGoal, goalMode },
    }
    dispatch({ type: 'UPDATE_SETTINGS', patch })
    // An answer edited from You arrives here before the profile state updates.
    const baselineMetric = initialBaselineMetric(state, answers, today)
    if (baselineMetric) dispatch({ type: 'SET_METRIC', date: today, patch: baselineMetric })
    if (returning) toast('Saved')
    onClose()
    if (!startTraining) return

    let session = state.activeWorkout
    if (!session) {
      const saved = {
        ...state,
        settings: { ...state.settings, ...patch },
        metrics: baselineMetric
          ? { ...state.metrics, [today]: { ...state.metrics[today], ...baselineMetric } }
          : state.metrics,
      }
      const now = Date.now()
      const todayOptions = todayChoice(saved, today)
      if (baselineDue(saved, today)) session = buildBaselineSession(saved, { today, now, location: todayOptions.location })
      if (!session) {
        const plan = buildDailyPlan(saved, { today, now, ...todayOptions })
        if (plan.items.length) {
          const place = resolvePlace(patch.training, plan.location)
          session = prepareSession(buildSession({ ...plan, placeName: place.name, equipmentProfile: patch.training }, {
            workouts: saved.workouts,
            customExercises: saved.customExercises,
            unit: saved.settings.weightUnit,
            loads: loadsAt(patch.training, plan.location),
            now,
          }))
        }
      }
      if (session) dispatch({ type: 'SET_ACTIVE_WORKOUT', session })
    }
    if (session) {
      unlockAudio()
      onStart()
    } else toast('No exercises fit this place', 'info')
  }
  const advance = () => {
    if (step === 'welcome' && introSlide < INTRO_SLIDES - 1) {
      setIntroSlide((i) => Math.min(i + 1, INTRO_SLIDES - 1))
      return
    }
    if (responseFor) {
      move(nextStep)
      return
    }
    if ((step === 'review' && returning) || (step === 'ready-demo' && !returning)) {
      // "Later today" and "Not sure" finish setup without opening a workout.
      finish(null, step === 'ready-demo' && !returning && startsNow)
      return
    }
    if (step === 'photo-choice' && p.baselineMode === 'none') {
      move(afterBaseline, { ...p, baselineMode: 'none' })
      return
    }
    if (step === 'manual') {
      const result = readManualBaseline(manualEntry)
      if (!result.valid) return
      move(afterBaseline, { ...p, baselineMode: 'manual', manualBaseline: { ...result.value, date: today } })
      return
    }
    move(nextStep)
  }
  const back = () => {
    if (responseFor) {
      setResponseFor(null)
      persist(step, p, editingGroup, null)
      return
    }
    if (step === editingGroup || (step === 'manual' && returning)) {
      setCurrent('review')
      setEditingGroup(null)
      return
    }
    if (step === 'manual') {
      move('photo-choice')
      return
    }
    // Back from the plan returns to the last question, not to the screen that built it.
    const previous = steps[Math.max(0, index - 1)]
    move(previous === 'building-demo' ? steps[Math.max(0, index - 2)] : previous)
  }
  const testExit =
    !returning && DEV ? (
      <button
        title="Exit setup for testing"
        aria-label="Exit setup for testing"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-faint"
        onClick={close}
      >
        <Icon name="x" size={13} />
      </button>
    ) : null
  const story = isStoryStep(step) && !recap
  const gateKey = `${step}:${responseFor || ''}`
  const waitMs =
    !returning && !responseFor && !watched.current.has(step) && !reducedMotion() ? CTA_WAIT[step] || 0 : 0
  const waiting = waitMs > 0 && readyKey !== gateKey
  useEffect(() => {
    if (!waitMs) return undefined
    const timer = setTimeout(() => {
      watched.current.add(step)
      setReadyKey(gateKey)
    }, waitMs)
    return () => clearTimeout(timer)
  }, [gateKey, waitMs, step])
  const paywall = PAYWALL_STEPS.includes(step)
  const ownCta = story && OWN_CTA_STEPS.includes(step)
  const storyProps = {
    step,
    headingRef: heading,
    state,
    profile: p,
    set,
    name,
    today,
    now: demoNow,
    goalMode,
    weeklyGoal,
    setGoalMode,
    setWeeklyGoal,
    onNext: () => move(nextStep),
    introSlide,
    setIntroSlide,
    onBack: back,
    onSubscribe: finish,
    startingSession: skipStart ? null : startingSession,
    // The weights question offers the session even after "just start" is picked.
    startingPreview: startingSession,
  }
  // First run: the photos are the time capsule. Sealing saves them as a check-in
  // that stays hidden until it opens, and keeps the draft for a look-over they
  // may still ask for.
  const capsuleRun = !returning && !editingGroup && Boolean(p.photoCapsule?.want)
  const sealCapsule = async () => {
    const draft = await photoDraft('read').catch(() => null)
    // Never a silent tap: without the photos there is nothing to seal.
    if (!draft?.photos || !Object.values(draft.photos).some(Boolean)) {
      toast('Your photos couldn’t be found. Take them again.', 'info')
      return
    }
    // A retake after sealing goes straight to the look-over they asked for.
    const id = p.photoCapsule.checkinId || uid()
    const sealedOn = p.photoCapsule.sealedOn || today
    const opensOn = p.photoCapsule.opensOn || capsuleOpensOn(today)
    const angles = Object.keys(draft.photos).filter((a) => draft.photos[a])
    try {
      await saveCheckin({
        id,
        date: today,
        createdAt: Date.now(),
        photoCount: angles.length,
        previews: Object.fromEntries(angles.map((a) => [a, draft.photos[a].preview])),
        review: null,
        capsule: { sealedOn, opensOn },
        ...(draft.synthetic ? { synthetic: true, sample: true } : {}),
      })
    } catch {
      toast('Your photos couldn’t be saved. Free up space and try again.', 'info')
      return
    }
    const photoCapsule = { ...p.photoCapsule, checkinId: id, photos: angles, sealedOn, opensOn }
    const next = { ...p, baselineMode: draft.synthetic ? 'test' : 'photos', baselinePhotoId: id, baselineReviewed: false, photoCapsule }
    move(p.photoCapsule.checkinId && p.photoCapsule.ai === 'yes' ? 'photo-read' : 'capsule-sealed', next)
  }
  if (step === 'photos' && isAdult(p))
    return (
      <>
      <PhotoCheckins
        onboarding
        profile={p}
        onClose={close}
        onBack={() => move(editingGroup === 'photos' ? 'review' : capsuleRun ? 'capsule' : 'photo-choice')}
        onManual={() => move(capsuleRun ? nextOnboardingStep('capsule', { ...p, photoCapsule: null }, null, ONBOARDING_OPTIONS) : 'manual', { ...p, baselineMode: 'manual', manualEntry, ...(capsuleRun ? { photoCapsule: null } : {}) })}
        captureOnly={capsuleRun}
        // First run: adults are asked about the AI on its own screens after the
        // photos are taken.
        onCaptured={capsuleRun ? sealCapsule : !returning && !editingGroup ? () => move('photo-ai', { ...p, baselineMode: 'photos', baselinePhotoId: null, baselineReviewed: false }) : undefined}
        onComplete={(checkin, focusPatch) =>
          move(afterBaseline, {
            ...p,
            ...focusPatch,
            baselineMode: checkin.synthetic ? 'test' : 'photos',
            baselinePhotoId: checkin.id,
          })
        }
      />
      {leaveDialog}
      </>
    )
  if (!returning)
    return (
      <div ref={inkDialog} role="dialog" aria-modal="true" aria-label="Set up your plan" tabIndex={-1} style={{ outline: "none" }}>
      <InkOnboarding
        {...storyProps}
        steps={steps}
        setP={setP}
        choose={choose}
        setName={setName}
        goTo={(to) => move(to)}
        onPrimary={advance}
        onBack={index > 0 ? back : null}
        onExit={DEV ? close : null}
        onSubscribe={(choice) =>
          move(nextStep, {
            ...p,
            offerChoice: { plan: choice.plan, trial: Boolean(choice.trial), offer: false, at: Date.now() },
          })
        }
        pickAge={pickAge}
        checkingAge={checkingAge}
        environmentValid={environmentValid}
        setEnvironmentValid={setEnvironmentValid}
        startsNow={startsNow}
        manualEntry={manualEntry}
        manualValid={readManualBaseline(manualEntry).valid}
        onPhotos={isAdult(p) ? () => move('photos', { ...p, baselineMode: 'photos' }) : undefined}
        onSkip={() => move(afterBaseline, { ...p, baselineMode: 'none' })}
        finishPhotos={(patch) => move(afterBaseline, { ...p, ...patch })}
      />
      </div>
    )
  return (
    <>
    <Modal
      open
      fullScreen
      dismissible={returning}
      // First run opens straight into setup; only an edit slides in over the app.
      animate={returning}
      headerAction={testExit}
      header={
        paywall ? (
          <span aria-hidden="true" />
        ) : !returning ? (
          <SetupHeader
            fills={fills}
            label={step === 'review' ? 'Your plan' : onboardingStage(step).label}
            onBack={index > 0 ? back : null}
            action={testExit}
          />
        ) : null
      }
      hideHandle={!returning}
      className={`${!returning ? 'setup-dialog setup-dialog--paper' : ''} ${paywall ? 'setup-dialog--pay' : ''}`}
      bodyClassName={`${!returning ? 'setup-body' : ''} ${paywall ? 'setup-body--pay' : ''}`}
      footerClassName={!returning ? 'setup-footer' : ''}
      onClose={close}
      title={
        recap
          ? recap.title
          : returning && step === 'review'
            ? 'All your answers'
            : TITLES[step] || 'Your training, adapted'
      }
      bodyKey={`${step}:${responseFor || 'question'}`}
      footer={
        ownCta ? null : (
        <div className="flex gap-3">
          {returning && index > 0 && step !== 'review' && !(single && step === initialGroup) && (
            <button className="btn-secondary min-h-12 px-5" onClick={back}>
              Back
            </button>
          )}
          <button
            className={`btn-primary min-h-12 flex-1 ${!responseFor && CTA_MOTION[step] ? CTA_MOTION[step] : ''} ${waiting ? 'cta-wait' : ''}`}
            style={waiting ? { '--wait': `${waitMs}ms` } : undefined}
            aria-disabled={waiting || undefined}
            disabled={
              (['equipment', 'home-loads', 'home-kettlebells'].includes(step) && !environmentValid) ||
              (step === 'sport-choice' && !p.sports.length) ||
              (step === 'age' && (checkingAge || (!p.onboardingAgeConfirmed && !returning))) ||
              (step === 'barriers' && !p.onboardingBarriers?.length) ||
              (step === 'reason' && !p.onboardingReason) ||
              (step === 'problem' && !p.onboardingProblem) ||
              (step === 'fallout' && !p.onboardingFallout) ||
              (step === 'manual' && !readManualBaseline(manualEntry).valid)
            }
            onClick={waiting ? undefined : advance}
          >
            {responseFor
              ? 'Continue'
              : single && nextStep === 'review'
              ? 'Save'
              : step === 'welcome'
                ? INTRO_CTA[introSlide]
                : step === 'review'
                ? returning
                  ? 'Save'
                  : 'See how it adapts'
                : step === 'barriers' && p.onboardingBarriers?.filter((id) => id !== 'none').length
                  ? `Fix ${p.onboardingBarriers.filter((id) => id !== 'none').length === 1 ? 'this' : `these ${p.onboardingBarriers.filter((id) => id !== 'none').length}`}`
                  : step === 'ready-demo' && !DEV && !startsNow
                    ? 'Go to my plan'
                    : NEXT_LABEL[step] || 'Continue'}
          </button>
        </div>
        )
      }
    >
      <div
        key={returning ? undefined : `${step}${responseFor ? '-response' : ''}`}
        className={`onboarding-question ${!returning ? `setup-page setup-page--${responseFor ? 'response' : step} screen-in screen-in--${slide}` : ''}`}
      >
        {recap ? (
          <SetupRecap
            scene={onboardingScene(step, p, true)}
            chapter={recap.chapter}
            title={recap.title}
            headingRef={heading}
          />
        ) : story ? (
          <>
            <OnboardingStory key={step} {...storyProps} />
            {step === 'welcome' && (
              <div className="mt-4 space-y-2 text-[13px] text-ink2">
                <p>{HEALTH_NOTICE}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  <InfoButton page="privacy" publicLink />
                  <InfoButton page="health" publicLink />
                  <InfoButton page="support" publicLink />
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {!returning && step !== 'review' && (
              <QuestionHead step={step} headingRef={heading} title={TITLES[step]} />
            )}
            {HINTS[step] && <p className="setup-hint">{HINTS[step]}</p>}
            {step === 'photo-choice' && (
              <StoryOptions
                label="Starting point"
                options={[
                  ...(isAdult(p) ? [{ id: 'photos', title: 'Take photos', icon: 'camera' }] : []),
                  { id: 'manual', title: 'Height and weight', icon: 'note' },
                  { id: 'none', title: 'Skip for now', icon: 'arrowRight' },
                ]}
                value={p.baselineMode}
                onSelect={(baselineMode) => set({ baselineMode })}
              />
            )}
            {step === 'goal' && (
              <ArtOptions
                label="Main goal"
                options={[
                  { id: 'Build muscle', title: 'Build muscle', art: 'muscle' },
                  { id: 'Get stronger', title: 'Get stronger', art: 'strength' },
                  ...(p.onboardingAgeConfirmed === true && p.ageGroup === '18+' ? [{ id: 'Lose weight', title: 'Lose weight', art: 'weight' }] : []),
                  { id: 'General fitness', title: 'Feel fitter', art: 'rhythm' },
                ]}
                value={p.goal}
                onSelect={(goal) => set({ goal })}
              />
            )}
            {step === 'physique' && (
              <>
                <ArtOptions
                  label="Build preference"
                  layout="row"
                  options={physiqueOptions(p.goal, p.ageGroup).map((o) => ({ id: o.id, title: o.label, art: o.scene }))}
                  value={physiqueChoice(p)}
                  onSelect={(id) => set({ idealPhysique: { goal: p.goal, id } })}
                />
                <button type="button" className="q-skip" onClick={() => choose({ idealPhysique: null })}>
                  Not sure yet
                </button>
              </>
            )}
            {step === 'experience' && (
              <StoryOptions
                label="Experience"
                options={EXPERIENCE_OPTIONS.map(([id, title], i) => ({ id, title, icon: i + 1 }))}
                value={p.experience}
                onSelect={(experience) => set({ experience })}
              />
            )}
            {step === 'about' && (
              <Field label="Name (optional)" hideLabel={!returning}>
                <input
                  className={`input ${!returning ? 'q-input' : ''}`}
                  autoComplete="given-name"
                  aria-label="Your name"
                  value={name}
                  maxLength={60}
                  placeholder="First name"
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
            )}
            {step === 'gender' && (
              <StoryOptions
                label="Gender"
                layout="grid"
                options={['Man', 'Woman', 'Non-binary', 'Prefer not to say'].map((v) => ({ id: v, title: v }))}
                value={p.gender}
                onSelect={(gender) => set({ gender })}
              />
            )}
            {step === 'age' && (
              <fieldset disabled={checkingAge}>
                <StoryOptions
                  label="Age group"
                  layout="grid"
                  // Editing later never offers Under 13: a stray tap would lock the
                  // app. First run asks, then confirms, on the Ink age screen.
                  options={SETTINGS_AGE_OPTIONS.map(([id, title]) => ({ id, title }))}
                  value={p.onboardingAgeConfirmed ? p.ageGroup : null}
                  onSelect={pickAge}
                />
                {checkingAge && <p role="status" className="setup-hint">Checking age range…</p>}
              </fieldset>
            )}
            {!returning && step === 'age' && <p className="setup-hint">AI features are for adults only. Workout planning and logging are available without AI. Apple may ask for an age range where required.</p>}
            {step === 'barriers' && (
              <StoryOptions
                multi
                label="Training obstacles"
                options={ONBOARDING_BARRIERS.map(([id, title, icon]) => ({ id, title, icon }))}
                value={p.onboardingBarriers}
                onSelect={(id) => set({ onboardingBarriers: toggleOnboardingBarrier(p.onboardingBarriers, id) })}
              />
            )}
            {step === 'variety' && (
              <StoryOptions
                label="Variety"
                options={VARIETY_OPTIONS.map(([id, title, sub], i) => ({
                  id,
                  title,
                  ...(id === 'balanced' ? { detail: sub } : {}),
                  icon: ['target', 'repeat', 'sparkle'][i],
                }))}
                value={p.variety}
                onSelect={(variety) => set({ variety })}
              />
            )}
            {step === 'sports' && (
              <ArtOptions
                label="Sport"
                layout="row"
                options={[
                  { id: true, title: 'Yes, I play', art: 'sports' },
                  { id: false, title: 'Not right now', art: 'neutral' },
                ]}
                value={Boolean(p.wantsSport || p.sports.length)}
                onSelect={(yes) => set({ wantsSport: yes, sports: yes ? p.sports : [] })}
              />
            )}
            {step === 'sport-choice' && (
              <>
                <input
                  type="search"
                  className="input mt-3"
                  aria-label="Find a sport"
                  placeholder="Find a sport"
                  value={sportSearch}
                  onChange={(e) => setSportSearch(e.target.value)}
                />
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {SPORTS.filter((s, i) =>
                    sportSearch.trim()
                      ? s.name.toLowerCase().includes(sportSearch.toLowerCase().trim())
                      : allSports || i < 8 || p.sports.includes(s.id),
                  ).map((s) => (
                    <Choice
                      key={s.id}
                      value={s.id}
                      selected={p.sports.includes(s.id)}
                      onClick={() => toggle('sports', s.id)}
                    >
                      <span className="block font-semibold">{s.name}</span>
                    </Choice>
                  ))}
                </div>
                {!sportSearch.trim() && (
                  <button
                    type="button"
                    className="btn-ghost mt-2 min-h-11 w-full"
                    onClick={() => setAllSports(!allSports)}
                  >
                    {allSports ? 'Show fewer sports' : 'More sports'}
                  </button>
                )}
                {sportSearch.trim() &&
                  !SPORTS.some((s) => s.name.toLowerCase().includes(sportSearch.toLowerCase().trim())) && (
                    <>
                      <p className={`mt-3 text-[14px] text-muted ${p.sports.length ? '' : 'text-center'}`}>
                        {p.sports.length ? 'No match. Try another name.' : 'No match. Not every sport is listed yet.'}
                      </p>
                      {/* An unlisted sport is still a yes: go on without naming it. */}
                      {!p.sports.length && (
                        <button type="button" className="btn-ghost mt-2 min-h-11 w-full" onClick={advance}>
                          Continue without picking one
                        </button>
                      )}
                    </>
                  )}
              </>
            )}
            {step === 'priority' && (
              <StoryOptions
                label="Priority"
                options={[
                  {
                    id: 'goal',
                    title: p.goal === 'General fitness' ? 'Feeling fitter' : p.goal,
                    icon: 'target',
                  },
                  { id: 'balanced', title: 'Both equally', icon: 'pair' },
                  {
                    id: 'sport',
                    title:
                      p.sports.length > 1 ? 'My sports' : SPORTS.find((x) => x.id === p.sports[0])?.name || 'My sport',
                    icon: 'sport',
                  },
                ]}
                value={p.sportPriority}
                onSelect={(sportPriority) => set({ sportPriority })}
              />
            )}
            {step === 'location' && (
              <ArtOptions
                label="Usual place"
                layout="rows"
                options={placesOf(p).map((place) => ({
                  id: place.id,
                  title: place.name,
                  detail: PLACE_DETAIL[place.id] || PLACE_DETAIL[place.base],
                  art: LOCATION_SCENE[place.id] || LOCATION_SCENE[place.base] || 'location',
                }))}
                value={p.location}
                onSelect={(location) => set(placePatch(location))}
              />
            )}
            {step === 'home' && (
              <StoryOptions
                label="Home training"
                options={[
                  { id: true, title: 'Yes, sometimes', icon: 'home' },
                  { id: false, title: 'Not for now', icon: 'x' },
                ]}
                value={Boolean(p.hasHomeSetup)}
                onSelect={(hasHomeSetup) => set({ hasHomeSetup })}
              />
            )}
            {['equipment', 'home-loads', 'home-kettlebells', 'home-barbell'].includes(step) && (
              <EnvironmentFields
                place={resolvePlace(p, 'home')}
                compact
                variant="icons"
                key={step}
                section={{ equipment: 'equipment', 'home-loads': 'loads', 'home-kettlebells': 'kettlebells', 'home-barbell': 'barbell' }[step]}
                onChange={(patch) => setP((prev) => updatePlace(prev, 'home', patch))}
                unit={state.settings.weightUnit}
                onValidityChange={setEnvironmentValid}
              />
            )}
            {step === 'movement' && (
              <MovementFields value={p.onTheGo} onChange={(onTheGo) => set({ onTheGo })} />
            )}
            {step === 'time' && (
              <StoryOptions
                label="Session length"
                layout="grid"
                options={[
                  ...[...TIME_OPTIONS, ...(!TIME_OPTIONS.includes(p.minutes) && !p.flexibleTime ? [p.minutes] : [])].map(
                    (m) => ({ id: m, num: m, unit: 'min' }),
                  ),
                  { id: 'flexible', title: 'It varies', icon: 'clock', wide: true },
                ]}
                value={p.flexibleTime ? 'flexible' : p.minutes}
                onSelect={(minutes) => set(timePatch(minutes))}
              />
            )}
            {step === 'comfort' && (
              <BodyAreaPicker
                value={p.avoidMuscles}
                onChange={(avoidMuscles) => set({ avoidMuscles })}
                label="Areas to avoid"
              />
            )}
            {step === 'manual' && (
              <>
                <ManualBaselineFields value={manualEntry} onChange={(manualEntry) => set({ manualEntry })} />
                {isAdult(p) && (
                  <button className="btn-ghost mt-4 w-full" onClick={() => move('photos', { ...p, baselineMode: 'photos' })}>
                    Use photos instead
                  </button>
                )}
                <button className="btn-ghost mt-2 w-full" onClick={() => move(afterBaseline, { ...p, baselineMode: 'none' })}>
                  Skip measurements
                </button>
              </>
            )}
            {step === 'review' && (
              <>
                <div className="dash-rows !bg-surface2">
                    {[
                      ['goal', p.goal === 'General fitness' ? 'Feel fitter' : p.goal],
                      // Experience changes sets, exercise options and targets, so it stays one tap away.
                      ['experience', p.experience],
                      [
                        'barriers',
                        p.onboardingBarriers
                          ?.filter((id) => id !== 'none')
                          .map((id) => ONBOARDING_BARRIERS.find(([key]) => key === id)?.[1])
                          .join(', ') || 'Nothing',
                      ],
                      [
                        'variety',
                        {
                          familiar: 'Keep it familiar',
                          balanced: 'A mix of both',
                          more: 'Try new exercises',
                        }[p.variety],
                      ],
                      ['time', p.flexibleTime ? 'Time varies' : `${p.minutes} min`],
                      ['rhythm', goalMode === 'flexible' ? 'Whenever I’m free' : `${weeklyGoal} days a week`],
                      ['location', p.location === 'home' ? 'Home setup' : resolvePlace(p, p.location).name],
                      [
                        'sports',
                        p.sports.length
                          ? p.sports.map((id) => SPORTS.find((s) => s.id === id)?.name).join(', ')
                          : 'No sport',
                      ],
                      [
                        p.baselineMode === 'none' || p.ageGroup === 'under-13' ? 'photo-choice' : p.baselineMode === 'manual' ? 'manual' : 'photos',
                        p.baselineMode === 'manual'
                          ? 'Height and weight'
                          : p.baselineMode === 'test'
                            ? 'Photos'
                            : p.baselinePhotoId
                              ? 'Photos'
                              : 'Not added',
                      ],
                    ].map(([group, label]) => (
                      <button
                        key={group}
                        onClick={() => {
                          setCurrent(group)
                          setEditingGroup(group)
                        }}
                      >
                        {CHECK_LABEL[group]}
                        <em>{label}</em>
                      </button>
                    ))}
                </div>
                {suggestedLevel && suggestedLevel !== p.experience && (
                  <button
                    type="button"
                    className="btn-secondary mt-4 min-h-12 w-full"
                    onClick={() => set({ experience: suggestedLevel })}
                  >
                    Make my workouts harder
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
    </Modal>
    {leaveDialog}
    </>
  )
}
const CHECK_LABEL = {
  goal: 'Goal',
  experience: 'Level',
  barriers: 'Obstacles',
  variety: 'Variety',
  time: 'Time',
  rhythm: 'How often',
  location: 'Place',
  sports: 'Sports',
  photos: 'Body',
  'photo-choice': 'Body',
  manual: 'Body',
}
