export const ONBOARDING_VERSION = 2
/** Why someone opened Tally. Each answer gets its own demo straight away. */
export const REASON_OPTIONS = [
  ['lift', 'Not sure what to lift', 'help'],
  ['time', 'Never enough time', 'clock'],
  ['places', 'Gym some days, home others', 'home'],
  ['consistency', 'I keep falling off', 'repeat'],
]
/** The demo that answers each reason (shown once, so it is skipped later). */
export const REASON_DEMO = { lift: 'feel-demo', time: 'midworkout-demo', places: 'equipment-demo', consistency: 'rollover-demo' }
/**
 * The reason doubles as the obstacle Tally works around, so nobody is asked
 * the same thing twice. These ids are ONBOARDING_BARRIERS keys.
 */
export const REASON_BARRIERS = { lift: ['unsure'], time: ['time'], places: ['schedule'], consistency: ['starting'] }

export function onboardingSteps(p, { previewPaywall = false } = {}) {
  // Someone who finished this version of setup edits from the plan review:
  // their obstacles are a question of their own, and the walk ends at the review.
  const returning = Boolean(p.completed) && p.onboardingVersion === ONBOARDING_VERSION
  // A demo already shown as the answer to "What brought you here?" isn't repeated.
  const answered = REASON_DEMO[p.onboardingReason]
  const once = (step) => (step === answered ? [] : [step])
  return [
    // Act 1: the promise from the ad, their reason answered at once, and how
    // Tally bends when a week goes wrong.
    'welcome',
    ...(returning ? ['barriers'] : ['reason', ...(answered ? ['reason-demo'] : [])]),
    'solution-demo',
    // The questions, one per screen. The workout under them builds as they answer.
    'age',
    'goal',
    'goal-demo',
    'physique',
    'experience',
    'rhythm',
    'year-demo',
    'time',
    'location',
    ...(p.location === 'home' ? [] : ['home']),
    ...(p.hasHomeSetup || p.location === 'home' ? ['equipment'] : []),
    ...((p.hasHomeSetup || p.location === 'home') && p.equipment?.includes('Dumbbells')
      ? ['home-loads']
      : []),
    ...(p.location === 'on-the-go' ? ['movement'] : []),
    ...once('equipment-demo'),
    'comfort',
    'recent-demo',
    'sports',
    ...(p.wantsSport || p.sports.length ? ['sport-choice', 'priority'] : []),
    'variety',
    'about',
    'gender',
    'photo-demo',
    'photo-choice',
    ...(!['manual', 'none'].includes(p.baselineMode) && p.ageGroup !== 'under-13' ? ['photos'] : []),
    ...(p.baselineMode === 'manual' ? ['manual'] : []),
    'building-demo',
    ...(returning
      ? ['review']
      : [
          // Act 2, big and simple: the plan is built, then one feature a screen.
          'starting-weights',
          ...(p.sports.length ? ['sport-demo'] : []),
          ...once('feel-demo'),
          ...once('midworkout-demo'),
          'path-demo',
          // Act 3: lock in the first session and start.
          'pledge',
          ...(previewPaywall ? ['value-demo'] : []),
          'ready-demo',
          ...(previewPaywall ? PAYWALL_STEPS : []),
        ]),
  ]
}
/** The three paywall screens. The store sheet and the one-time offer open over the last. */
export const PAYWALL_STEPS = ['paywall', 'paywall-reminder', 'paywall-plans']
// Six internal chapters keep progress stable across conditional branches.
// Steps no longer in the flow stay listed so older saved drafts still resume.
const CHAPTERS = [
  ['welcome', 'reason', 'reason-demo', 'problem', 'fallout', 'loop-demo', 'solution-demo'],
  ['age', 'goal', 'goal-demo', 'physique', 'experience', 'rhythm', 'year-demo', 'time', 'time-demo', 'compress-demo'],
  ['location', 'home', 'equipment', 'home-loads', 'movement', 'equipment-demo', 'comfort', 'recent-demo', 'recovery-demo', 'planning-demo', 'commit'],
  ['sports', 'sport-choice', 'priority', 'barriers', 'fix-demo', 'why-demo', 'barrier-demo', 'variety', 'about', 'gender'],
  ['photo-demo', 'photo-choice', 'photos', 'manual'],
  [
    'building-demo',
    'starting-weights',
    'review',
    'sport-demo',
    'squeeze-demo',
    'feel-demo',
    'midworkout-demo',
    'rollover-demo',
    'tally-demo',
    'path-demo',
    'pledge',
    'proof-demo',
    'value-demo',
    'ready-demo',
    ...PAYWALL_STEPS,
  ],
]
const CHAPTER_LABELS = ['Why Tally', 'About you', 'Your setup', 'Your week', 'Your body', 'Your plan']
export function onboardingStage(step) {
  if (step.startsWith('barrier-')) step = 'barrier-demo'
  const index = Math.max(
    0,
    CHAPTERS.findIndex((group) => group.includes(step)),
  )
  return { index, label: CHAPTER_LABELS[index], total: CHAPTERS.length }
}
/**
 * How full each chapter's segment of the progress bar is (0–1). Earlier
 * chapters are full, later ones empty; the current one fills as its own
 * questions are answered and completes on its recap (`done`).
 */
export function chapterFills(step, p, done = false) {
  const steps = onboardingSteps(p).filter((s) => s !== 'welcome')
  const here = onboardingStage(step).index
  return CHAPTERS.map((_, i) => {
    if (i < here) return 1
    if (i > here) return 0
    if (done || ['ready-demo', ...PAYWALL_STEPS].includes(step)) return 1
    const mine = steps.filter((s) => onboardingStage(s).index === i)
    return (Math.max(0, mine.indexOf(step)) + 1) / (mine.length + 1)
  })
}
/** Steps that edit an answer. Stories, the pledge and the paywall are first-run only. */
export function editableStep(step) {
  return !step.endsWith('-demo') && !['reason', 'starting-weights', 'problem', 'fallout', 'pledge', ...PAYWALL_STEPS].includes(step)
}
export function nextOnboardingStep(step, p, editingGroup = null, options) {
  const steps = onboardingSteps(p, options).filter((s) => !editingGroup || editableStep(s)),
    next = steps[steps.indexOf(step) + 1]
  const finished =
    (editingGroup === 'goal' && step === 'physique') ||
    (editingGroup === 'experience' && step === 'experience') ||
    (editingGroup === 'barriers' && step === 'barriers') ||
    (editingGroup === 'variety' && step === 'variety') ||
    (editingGroup === 'time' && step === 'time') ||
    (editingGroup === 'rhythm' && step === 'rhythm') ||
    (editingGroup === 'sports' &&
      ((step === 'sports' && !p.wantsSport && !p.sports.length) || step === 'priority')) ||
    (editingGroup === 'location' && !['home', 'equipment', 'home-loads', 'movement'].includes(next))
  return finished ? 'review' : next
}
/**
 * Chapter recaps are retired: the workout under each question now shows what
 * an answer changed, so no screen interrupts the questions to say it again.
 * A recap saved in an older draft resumes as the question itself.
 */
export function shouldShowOnboardingResponse() {
  return false
}
export function chapterRecap() {
  return null
}
export function restoredOnboardingResponse(draft, profile) {
  if (!draft || typeof draft.step !== 'string') return null
  return draft?.step === draft?.responseFor &&
    onboardingSteps(profile).includes(draft.step) &&
    shouldShowOnboardingResponse(draft.step, profile)
    ? draft.step
    : null
}
// The short reply shown after each setup answer: a title and one sentence.
export function onboardingResponse(step, p) {
  const home = p.hasHomeSetup || p.location === 'home'
  const responses = {
    welcome: ['Built around your day', 'Each session fits the time, place and energy you have.'],
    goal: [
      p.goal === 'Build muscle'
        ? 'Let’s build muscle.'
        : p.goal === 'Get stronger'
          ? 'Let’s get stronger.'
          : p.goal === 'Lose weight'
            ? 'Let’s make movement a habit.'
            : 'Let’s feel fitter.',
      p.goal === 'Build muscle'
        ? 'Your working sets will be balanced across your sessions.'
        : p.goal === 'Get stronger'
          ? 'Your logged sets guide when targets increase.'
          : p.goal === 'Lose weight'
            ? 'Keep strength in your routine, with activity you can return to.'
            : 'Strength and movement, fitted to the time you have.',
    ],
    experience: [
      p.experience === 'Starting out' ? 'We’ll show you how.' : 'Start with what you know.',
      p.experience === 'Starting out'
        ? 'Fewer sets, simple moves and guidance when you want it.'
        : 'Your first logged sets help set useful targets.',
    ],
    about: ['Thanks', 'Gender never decides your strength or your plan.'],
    sports: p.sports.length
      ? ['Your sport has a place here', 'Next, pick your sports and how much they count.']
      : ['That’s perfectly fine', 'We’ll focus on your main goal.'],
    'sport-choice': ['Warm-ups for your sport', 'Each sport gets its own warm-up.'],
    priority: [
      p.sportPriority === 'sport'
        ? 'Sport comes first.'
        : p.sportPriority === 'goal'
          ? 'Your goal comes first.'
          : 'Both shape your plan.',
      p.sportPriority === 'sport'
        ? 'Sport comes first. Games nearby mean lighter training.'
        : p.sportPriority === 'goal'
          ? 'Your goal comes first, with room for your sport.'
          : 'Add a practice or match and your next workout can adjust.',
    ],
    location: ['A starting place', 'You can pick another place before any workout.'],
    home: [
      home ? 'Let’s use what you have' : 'No home setup needed',
      home ? 'Home has its own equipment list.' : 'You can add home equipment later.',
    ],
    equipment: [
      'Only what you own',
      p.equipment.length
        ? `Home plans use ${p.equipment.join(', ').toLowerCase()}.`
        : 'Home plans use bodyweight moves.',
    ],
    'home-loads': [
      'Your actual weights.',
      'Suggested loads will fit your listed sizes. If the jump is too big, reps can change first.',
    ],
    movement: ['Your space counts', 'Plans fit your floor, space and position.'],
    time: [
      p.flexibleTime ? 'Time can change.' : `${p.minutes} minutes.`,
      'Change the time whenever you start a workout.',
    ],
    rhythm: [
      'No set workout days',
      p.goalMode === 'target'
        ? 'Any seven days count. Missed days don’t pile up.'
        : 'No weekly target. Train when it suits you.',
    ],
    comfort: [
      'Your comfort comes first',
      p.avoidMuscles?.length
        ? 'Those areas stay out of your plans.'
        : 'You can flag sore areas before any session.',
    ],
    photos: ['Your starting point', 'Three quick photos. AI review only with your permission.'],
  }
  return responses[step] || ['Made around your answers', 'Change these any time.']
}
