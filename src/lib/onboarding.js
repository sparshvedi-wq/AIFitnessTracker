import { endingSteps, ENDING_STEPS } from './ending.js'
import { isAdult, isTeen } from './ai-privacy.js'

export const ONBOARDING_VERSION = 2
/** The film the ending replaced. Saved drafts still name these. */
export const TRIAL_INTRO_STEPS = ['trial-one', 'trial-week', 'trial-weeks', 'trial-year', 'trial-name']
/** Why someone opened Tally. Each answer gets its own demo straight away. */
export const REASON_OPTIONS = [
  ['lift', 'Not sure what workouts to do', 'help'],
  ['time', 'Never enough time', 'clock'],
  ['places', 'Gym some days, home others', 'home'],
  ['consistency', 'I keep falling off', 'repeat'],
]
/** The demo that answers each reason (shown once, so it is skipped later). */
export const REASON_DEMO = {
  lift: 'feel-demo',
  time: 'midworkout-demo',
  places: 'equipment-demo',
  consistency: 'rollover-demo',
}
/**
 * The reason doubles as the obstacle Tally works around, so nobody is asked
 * the same thing twice. These ids are ONBOARDING_BARRIERS keys.
 */
export const REASON_BARRIERS = {
  lift: ['unsure'],
  time: ['time'],
  places: ['schedule'],
  consistency: ['starting'],
}

const homeSteps = (p) => [
  ...(p.location === 'home' ? [] : ['home']),
  ...(p.hasHomeSetup || p.location === 'home' ? ['equipment'] : []),
  ...((p.hasHomeSetup || p.location === 'home') && p.equipment?.includes('Dumbbells') ? ['home-loads'] : []),
  ...((p.hasHomeSetup || p.location === 'home') && p.equipment?.includes('Kettlebell')
    ? ['home-kettlebells']
    : []),
  ...((p.hasHomeSetup || p.location === 'home') && p.equipment?.includes('Barbell & rack')
    ? ['home-barbell']
    : []),
  ...(p.location === 'on-the-go' ? ['movement'] : []),
]
/** After the photos, adults on first run are offered the AI look-over. */
export const PHOTO_AI_STEPS = [
  'photo-ai',
  'photo-allow',
  'photo-read',
  'photo-top',
  'photo-next',
  'photo-rest',
]
/**
 * First-run teens (13–17) get no body photos and no AI. In their place: an
 * optional photo of their first workout that stays on the phone
 * (lib/workout-photo.js). The saved screen is only there once there's a photo.
 */
export const TEEN_PHOTO_STEPS = ['photo-teen', 'photo-teen-saved']
/**
 * Adults lock their starting photos away for three months right after signing:
 * the capsule, the photos, the seal, then whether AI may look them over. Saying
 * yes shows a short line-up of the checks; the look-over itself (and its
 * consent screen) runs after the paywall, so nobody who leaves there costs a
 * review.
 */
export const CAPSULE_STEPS = ['capsule', 'photos', 'capsule-sealed', 'capsule-ai', 'capsule-scan']
const capsuleSteps = (p) => {
  const c = p.photoCapsule || {}
  if (!c.want) return ['capsule']
  return ['capsule', 'photos', ...(c.checkinId ? ['capsule-sealed', 'capsule-ai'] : []), ...(c.ai === 'yes' ? ['capsule-scan'] : [])]
}
/** After the paywall: the look-over they asked for, starting at its consent screen. */
export const CAPSULE_REVIEW_STEPS = PHOTO_AI_STEPS.slice(1)
const capsuleReview = (p) => (p.photoCapsule?.checkinId && p.photoCapsule.ai === 'yes' ? CAPSULE_REVIEW_STEPS : [])
const teenPhotoSteps = (p) => (p.firstWorkoutPhoto?.id ? TEEN_PHOTO_STEPS : TEEN_PHOTO_STEPS.slice(0, 1))
const photoSteps = (p, firstRun = false) => [
  ...(!['manual', 'none'].includes(p.baselineMode) && isAdult(p) ? ['photos'] : []),
  // The look-over steps: while they decide, and after a look-over they chose.
  // Photos kept private (or saved without AI) skip them, Back included.
  ...(firstRun &&
  ['photos', 'test'].includes(p.baselineMode) &&
  isAdult(p) &&
  (!p.baselinePhotoId || p.baselineReviewed)
    ? PHOTO_AI_STEPS
    : []),
  ...(p.baselineMode === 'manual' ? ['manual'] : []),
]

/**
 * First run, four chapters. One question a screen, a short moment after most
 * answers, and a page closing each chapter. The plan is written and signed
 * before the paywall; questions that only tune the first week (starting
 * weights, body photos) come after it.
 */
function firstRunSteps(p, previewPaywall) {
  const sport = p.wantsSport || p.sports.length
  return [
    // The opening: the hook, what they've tried, what that costs, the fix.
    'welcome',
    'tried',
    'stakes',
    'adapts',
    // I · You
    'reason',
    'reason-moment',
    'about',
    'age',
    ...(isAdult(p) ? ['exact-age'] : []),
    'gender',
    'hello',
    'goal',
    'goal-moment',
    // Under 18, nobody is asked what they want to look like.
    ...(isAdult(p) ? ['physique'] : []),
    // The day they’re doing this for. It comes back before the paywall.
    ...(p.ageGroup === 'under-13'
      ? []
      : ['target', ...(p.targetBy === 'event' ? ['target-event'] : []), 'target-moment']),
    // The reassurance that used to follow is now part of the question.
    'experience',
    // II · Your week
    'rhythm',
    'rhythm-moment',
    'time',
    'time-moment',
    'location',
    ...homeSteps(p),
    'place-moment',
    'when',
    'busy-moment',
    // III · Your body
    'comfort',
    ...(p.avoidMuscles?.length ? ['comfort-moment'] : []),
    'sports',
    ...(sport ? ['sport-choice', 'priority', 'sport-moment'] : []),
    'variety',
    'variety-moment',
    // IV · Your plan. No chapter recaps: the header tally strikes through instead.
    'building-demo',
    'plan-ready',
    'handled',
    'projection',
    'pledge',
    'sign',
    'signed',
    // Signed, so this is theirs: adults put today's photos away while it feels new.
    ...(isAdult(p) ? capsuleSteps(p) : []),
    // Then the imagine, which can picture the capsule opening, and the unlock.
    ...(previewPaywall ? [...endingSteps(p), ...PAYWALL_STEPS] : []),
    'starting-weights',
    ...(isTeen(p) ? teenPhotoSteps(p) : isAdult(p) ? [...capsuleReview(p), ...(p.baselineMode === 'manual' ? ['manual'] : [])] : []),
    'ready-demo',
  ]
}

export function onboardingSteps(p, { previewPaywall = false } = {}) {
  // Someone who finished this version of setup edits from the plan review:
  // their obstacles are a question of their own, and the walk ends at the review.
  const returning = Boolean(p.completed) && p.onboardingVersion === ONBOARDING_VERSION
  if (!returning) return firstRunSteps(p, previewPaywall)
  // A returning person walking setup from the start ends at their plan review.
  const answered = REASON_DEMO[p.onboardingReason]
  return [
    'welcome',
    'barriers',
    'solution-demo',
    'age',
    'goal',
    'goal-demo',
    ...(isAdult(p) ? ['physique'] : []),
    'experience',
    'rhythm',
    'year-demo',
    'time',
    'location',
    ...homeSteps(p),
    ...(answered === 'equipment-demo' ? [] : ['equipment-demo']),
    'comfort',
    'recent-demo',
    'sports',
    ...(p.wantsSport || p.sports.length ? ['sport-choice', 'priority'] : []),
    'variety',
    'about',
    'gender',
    ...(isAdult(p) ? ['photo-demo', 'photo-choice', ...photoSteps(p)] : []),
    'building-demo',
    'review',
  ]
}
/** Guard the resolved screen, including steps renamed by a draft migration. */
export function beforeAgeConfirmation(step, steps, profile) {
  const age = steps.indexOf('age')
  return !isAdult(profile) && !isTeen(profile) && age !== -1 && steps.indexOf(step) > age ? 'age' : step
}

/** The paywall. Development builds only until a store is connected. */
export const PAYWALL_STEPS = ['paywall-plans']
// Six internal chapters keep progress stable across conditional branches.
// Steps no longer in the flow stay listed so older saved drafts still resume.
const CHAPTERS = [
  [
    'welcome',
    'tried',
    'stakes',
    'adapts',
    'reason',
    'reason-moment',
    'about',
    'age',
    'exact-age',
    'gender',
    'hello',
    'goal',
    'goal-moment',
    'physique',
    'target',
    'target-event',
    'target-moment',
    'experience',
    'experience-moment',
    'page-one',
    'reason-demo',
    'problem',
    'fallout',
    'loop-demo',
    'solution-demo',
    'goal-demo',
    'barriers',
  ],
  [
    'chapter-two',
    'rhythm',
    'rhythm-moment',
    'time',
    'time-moment',
    'location',
    'home',
    'equipment',
    'home-loads',
    'home-kettlebells',
    'home-barbell',
    'movement',
    'place-moment',
    'when',
    'busy-moment',
    'year-demo',
    'time-demo',
    'compress-demo',
    'equipment-demo',
    'planning-demo',
    'commit',
  ],
  [
    'chapter-three',
    'comfort',
    'comfort-moment',
    'sports',
    'sport-choice',
    'priority',
    'sport-moment',
    'variety',
    'variety-moment',
    'page-three',
    'recent-demo',
    'recovery-demo',
    'fix-demo',
    'why-demo',
    'barrier-demo',
    'photo-demo',
  ],
  [
    'chapter-four',
    'building-demo',
    'plan-ready',
    'handled',
    'learns-moment',
    'projection',
    'pledge',
    'sign',
    'signed',
    'capsule',
    'capsule-sealed',
    'capsule-ai',
    'capsule-scan',
    'review',
    'sport-demo',
    'squeeze-demo',
    'feel-demo',
    'midworkout-demo',
    'rollover-demo',
    'tally-demo',
    'path-demo',
    'proof-demo',
    'value-demo',
  ],
  [
    ...TRIAL_INTRO_STEPS,
    ...ENDING_STEPS,
    'paywall-reminder',
    ...PAYWALL_STEPS,
    'paywall',
    'offer',
    'starting-weights',
    'photo-choice',
    'photos',
    ...PHOTO_AI_STEPS,
    ...TEEN_PHOTO_STEPS,
    'manual',
    'ready-demo',
  ],
]
const CHAPTER_LABELS = ['You', 'Your week', 'Your body', 'Your plan', 'Setup']
export function onboardingStage(step) {
  if (step.startsWith('barrier-')) step = 'barrier-demo'
  const index = Math.max(
    0,
    CHAPTERS.findIndex((group) => group.includes(step)),
  )
  return { index, label: CHAPTER_LABELS[index], total: CHAPTERS.length }
}
/** The opening screens before the first chapter starts. */
export const OPENING = ['welcome', 'tried', 'stakes', 'adapts']
/**
 * How full each chapter's segment of the progress bar is (0–1). Earlier
 * chapters are full, later ones empty; the current one fills as its own
 * questions are answered and completes on its recap (`done`).
 */
export function chapterFills(step, p, done = false) {
  const steps = onboardingSteps(p).filter((s) => !OPENING.includes(s))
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
  return (
    !/-demo$|-moment$|^page-|^chapter-/.test(step) &&
    ![
      'reason',
      'starting-weights',
      'problem',
      'fallout',
      'pledge',
      'hello',
      'plan-ready',
      'handled',
      'projection',
      'sign',
      'signed',
      'exact-age',
      'target',
      'target-event',
      ...CAPSULE_STEPS.filter((id) => id !== 'photos'),
      ...ENDING_STEPS,
      ...PAYWALL_STEPS,
    ].includes(step)
  )
}
export function nextOnboardingStep(step, p, editingGroup = null, options) {
  const steps = onboardingSteps(p, options).filter((s) => !editingGroup || editableStep(s)),
    next = steps[steps.indexOf(step) + 1]
  const finished =
    (editingGroup === 'goal' && (step === 'physique' || (step === 'goal' && !isAdult(p)))) ||
    (editingGroup === 'experience' && step === 'experience') ||
    (editingGroup === 'barriers' && step === 'barriers') ||
    (editingGroup === 'variety' && step === 'variety') ||
    (editingGroup === 'time' && step === 'time') ||
    (editingGroup === 'rhythm' && step === 'rhythm') ||
    (editingGroup === 'sports' &&
      ((step === 'sports' && !p.wantsSport && !p.sports.length) || step === 'priority')) ||
    (editingGroup === 'location' &&
      !['home', 'equipment', 'home-loads', 'home-kettlebells', 'home-barbell', 'movement'].includes(next))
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
