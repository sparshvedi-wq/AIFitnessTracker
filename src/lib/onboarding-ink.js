// The words and progress for the first-run setup ("Ink" flow): four chapters
// of one question a screen, a short moment between them, and a page at the end
// of each chapter that says the answers back as one sentence. No numbers or
// planner mechanics are shown here; that is on purpose.
import { SPORTS } from './sports.js'
import { targetPhrase } from './ending.js'

export const INK_CHAPTER_LABELS = ['You', 'Your week', 'Your body', 'Your plan']

/** Steps with a dark background. */
export const INK_DARK_STEPS = ['time-moment', 'busy-moment', 'variety-moment', 'building-demo', 'handled', 'signed', 'photo-read', 'capsule', 'capsule-sealed', 'capsule-scan']
/** The page that closes each chapter. */
export const INK_PAGES = ['page-one', 'page-two', 'page-three']

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven']
export const numberWord = (n) => WORDS[n] || String(n)
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/**
 * A first-run draft saved on a screen the flow no longer has resumes at the
 * nearest screen that does. Anything not listed is kept as it is.
 */
const FIRST_RUN_MOVES = {
  'chapter-two': 'rhythm',
  'chapter-three': 'comfort',
  'chapter-four': 'building-demo',
  'reason-demo': 'reason-moment',
  problem: 'reason',
  fallout: 'reason',
  'loop-demo': 'reason',
  'solution-demo': 'about',
  'goal-demo': 'goal-moment',
  'year-demo': 'rhythm-moment',
  'time-demo': 'time-moment',
  'compress-demo': 'time-moment',
  'equipment-demo': 'place-moment',
  'planning-demo': 'comfort',
  commit: 'comfort',
  'recent-demo': 'comfort',
  'recovery-demo': 'sports',
  barriers: 'variety',
  'fix-demo': 'variety',
  'why-demo': 'variety',
  'barrier-demo': 'variety',
  'photo-demo': 'building-demo',
  // Chapter recaps and the moments folded into their questions.
  'page-one': 'rhythm',
  'page-two': 'comfort',
  'page-three': 'building-demo',
  'experience-moment': 'rhythm',
  'learns-moment': 'projection',
  review: 'plan-ready',
  'sport-demo': 'plan-ready',
  'squeeze-demo': 'handled',
  'feel-demo': 'handled',
  'midworkout-demo': 'handled',
  'rollover-demo': 'projection',
  'tally-demo': 'projection',
  'path-demo': 'projection',
  'proof-demo': 'pledge',
  'value-demo': 'signed',
  'paywall-reminder': 'paywall-plans',
  paywall: 'paywall-plans',
  offer: 'paywall-plans',
}
export function firstRunStep(step) {
  if (typeof step === 'string' && step.startsWith('barrier-')) return 'variety'
  // The film before the paywall became the ending.
  if (typeof step === 'string' && step.startsWith('trial-')) return 'end-why'
  return FIRST_RUN_MOVES[step] || step
}

/**
 * Where a step sits in the four chapters: `chapter` 1–4 (5 once all four are
 * done) and `marks` 0–4, the strokes inked in that chapter's tally.
 */
export function inkProgress(step, steps) {
  const at = steps.indexOf(step)
  if (at === -1) return { chapter: 1, marks: 0 }
  // Each chapter runs from its first question to the step before the next one.
  const starts = ['reason', 'rhythm', 'comfort', 'building-demo'].map((id) => steps.indexOf(id))
  const ends = [starts[1] - 1, starts[2] - 1, starts[3] - 1, steps.indexOf('signed')]
  if (starts.some((i) => i === -1) || ends[3] === -1 || at < starts[0]) return { chapter: 1, marks: 0 }
  for (let c = 0; c < 4; c += 1) {
    if (at <= ends[c]) {
      const span = ends[c] - starts[c] + 1
      return { chapter: c + 1, marks: Math.min(4, Math.ceil(((at - starts[c]) / span) * 4)) }
    }
  }
  return { chapter: 5, marks: 0 }
}

const GOAL_ROW = { 'Build muscle': 'Build muscle', 'Get stronger': 'Get stronger', 'Lose weight': 'Lose weight', 'General fitness': 'Feel fitter' }
const LEVEL_ROW = { 'Starting out': 'A fresh start', 'Some experience': 'Some experience', Experienced: 'Real experience' }
const REASON_ROW = { lift: 'Knowing what to do', time: 'The short days', places: 'Switching places', consistency: 'The weeks you miss' }

/**
 * The end of a chapter: three answers said back, each opening its question
 * again. Always three, so every chapter's page has the same shape.
 */
export function pageRows(page, p, { goalMode, weeklyGoal } = {}) {
  if (page === 'page-one')
    return [
      { lead: 'You want to', answer: [GOAL_ROW[p.goal] || 'Feel fitter', targetPhrase(p)].filter(Boolean).join(' '), step: 'goal' },
      { lead: 'You’re bringing', answer: LEVEL_ROW[p.experience] || 'A fresh start', step: 'experience' },
      { lead: 'We’ll handle', answer: REASON_ROW[p.onboardingReason] || 'The planning', step: 'reason' },
    ]
  if (page === 'page-two')
    return [
      { lead: 'You’ll train', answer: oftenPhrase(p, { goalMode, weeklyGoal }), step: 'rhythm' },
      { lead: 'It’ll take', answer: cap(durationPhrase(p)), step: 'time' },
      { lead: 'You’ll be', answer: cap(placePhrase(p)), step: 'location' },
    ]
  return [
    { lead: 'We’ll go easy on', answer: cap(areasPhrase(p.avoidMuscles)) || 'Nothing for now', step: 'comfort' },
    { lead: 'We’ll keep you fresh for', answer: sportLabel(p) || 'Everyday life', step: 'sports' },
    { lead: 'We’ll keep it', answer: VARIETY_ROW[p.variety] || VARIETY_ROW.balanced, step: 'variety' },
  ]
}

const DAYPART = { morning: 'morning', midday: 'lunchtime', evening: 'evening' }
/** "Three evenings a week", "Every morning", "Whenever you’re free". */
export function oftenPhrase(p, { goalMode, weeklyGoal }) {
  if (goalMode !== 'target') return 'Whenever you’re free'
  const part = DAYPART[p.trainingTime] || 'day'
  if (weeklyGoal >= 7) return `Every ${part}`
  return `${cap(numberWord(weeklyGoal))} ${part}${weeklyGoal === 1 ? '' : 's'} a week`
}

const DURATION = { 15: 'fifteen minutes', 30: 'half an hour', 45: 'forty-five minutes', 60: 'an hour' }
export const durationPhrase = (p) =>
  p.flexibleTime ? 'as long as you have' : DURATION[p.minutes] || `${p.minutes} minutes`

export function placePhrase(p) {
  const home = p.hasHomeSetup || p.location === 'home'
  if (p.location === 'home') return 'at home'
  if (p.location === 'on-the-go') return home ? 'on the go and at home' : 'wherever you are'
  if (p.location === 'gym') return home ? 'at the gym and at home' : 'at the gym'
  return home ? 'at your place and at home' : 'at your usual place'
}

// Two names for one sport say it once; two different sports say "or".
const sportName = (id) =>
  SPORTS.find((s) => s.id === id)
    ?.name.replace(/^(Soccer|Running) \/ .*/, '$1')
    .replace(' / ', ' or ')
export function sportLabel(p) {
  const names = (p.sports || []).map(sportName).filter(Boolean)
  if (!names.length) return null
  return names.length === 1 ? names[0] : `${names[0]} and more`
}
/** Their sport inside a sentence: "tennis", "rugby or American football". */
export const sportPhrase = (p) => sportLabel(p)?.toLowerCase().replace('american', 'American')
export function areasPhrase(areas = []) {
  const list = areas.map((a) => a.toLowerCase())
  if (!list.length) return null
  if (list.length === 1) return list[0]
  if (list.length === 2) return `${list[0]} and ${list[1]}`
  return `${list[0]}, ${list[1]} and more`
}
const VARIETY_ROW = { familiar: 'Familiar', balanced: 'Interesting', more: 'Fresh' }

/** The lines written on "Writing your plan…", from the answers, in words. */
export function writingLines(p, { goalMode, weeklyGoal }) {
  const goal = {
    'Build muscle': 'Muscle, built steadily',
    'Get stronger': 'Stronger, step by step',
    'Lose weight': 'Lighter and stronger',
    'General fitness': 'Fitter, every week',
  }[p.goal] || 'Fitter, every week'
  const when = { morning: 'mornings', midday: 'middays', evening: 'evenings' }[p.trainingTime] || 'days'
  const often = goalMode === 'target' ? `${cap(numberWord(weeklyGoal))} ${when} a week` : 'Whenever you’re free'
  const areas = areasPhrase(p.avoidMuscles)
  const sport = sportPhrase(p)
  return [
    goal,
    often,
    areas ? `Easy on your ${areas}` : `Fits ${durationPhrase(p)}`,
    sport ? `Fresh for ${sport}` : `Made for ${placePhrase(p)}`,
  ]
}

/** "Three evenings. That's it." under the week on the plan-ready screen. */
export function weekLine(p, { goalMode, weeklyGoal }) {
  if (goalMode !== 'target') return 'Whenever you’re free. That’s it.'
  const when = { morning: 'mornings', midday: 'lunchtimes', evening: 'evenings' }[p.trainingTime] || 'days'
  return `${cap(numberWord(weeklyGoal))} ${weeklyGoal === 1 ? when.replace(/s$/, '') : when}. That’s it.`
}

/** Which days of a Monday-first week are inked for N sessions, spread out. */
export function weekDays(n) {
  const spread = {
    1: [2],
    2: [1, 4],
    3: [0, 2, 5],
    4: [0, 2, 4, 6],
    5: [0, 1, 3, 4, 6],
    6: [0, 1, 2, 3, 4, 5],
    7: [0, 1, 2, 3, 4, 5, 6],
  }[n] || []
  return [0, 1, 2, 3, 4, 5, 6].map((i) => spread.includes(i))
}

const FILM_GOAL = { 'Build muscle': 'Building muscle', 'Get stronger': 'Getting stronger', 'Lose weight': 'Getting lighter', 'General fitness': 'Getting fitter' }
/**
 * The words of the film before the paywall. Each button asks what the next
 * scene answers. `late`: the line waits for the marks to come back.
 */
export function filmCopy(step, p, { goalMode, weeklyGoal }) {
  const when = { now: 'Yours is minutes away.', later: 'Yours is today.' }[p.firstSession] || 'Yours is ready when you are.'
  return {
    'trial-one': { title: 'It starts with one.', line: when, cta: 'Then what?' },
    'trial-week': { title: 'One becomes a week.', line: `${oftenPhrase(p, { goalMode, weeklyGoal }).replace(' a week', '')}. All planned.`, cta: 'And when life gets busy?' },
    'trial-weeks': { title: 'This is where plans fade.', line: 'Yours picks right back up.', late: true, cta: 'And in a year?' },
    'trial-year': { count: weeklyGoal * 52, title: 'workouts a year.', line: 'And you never planned one.', cta: 'Who does that?' },
    'trial-name': { title: 'That’s who.', line: `${FILM_GOAL[p.goal] || FILM_GOAL['General fitness']}, one mark at a time.`, cta: 'How do I start?' },
    'paywall-reminder': { title: 'Your first week is free.', cta: 'Choose my plan' },
  }[step]
}

/** The plan in one line on the paywall card. */
export function planSummary(p, { goalMode, weeklyGoal }) {
  const goal = { 'Build muscle': 'More muscle', 'Get stronger': 'Stronger', 'Lose weight': 'Lighter', 'General fitness': 'Fitter' }[p.goal] || 'Fitter'
  const when = { morning: 'mornings', midday: 'lunchtimes', evening: 'evenings' }[p.trainingTime] || 'days'
  const often = goalMode === 'target' ? `${numberWord(weeklyGoal)} ${when} a week` : 'whenever you’re free'
  const areas = areasPhrase(p.avoidMuscles)
  return `${goal}, ${often}${areas ? `, easy on the ${areas}` : ''}.`
}
