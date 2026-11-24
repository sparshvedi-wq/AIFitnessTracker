// The words and progress for the first-run setup ("Ink" flow): four chapters
// of one question a screen, a short moment between them, and a page at the end
// of each chapter that says the answers back as one sentence. No numbers or
// planner mechanics are shown here; that is on purpose.
import { SPORTS } from './sports.js'

export const INK_CHAPTER_LABELS = ['You', 'Your week', 'Your body', 'Your plan']

/** Steps with a dark background. */
export const INK_DARK_STEPS = ['time-moment', 'busy-moment', 'variety-moment', 'building-demo', 'handled', 'signed']
/** Chapter openers and chapter-close pages. */
export const INK_OPENERS = ['chapter-two', 'chapter-three', 'chapter-four']
export const INK_PAGES = ['page-one', 'page-two', 'page-three']

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven']
export const numberWord = (n) => WORDS[n] || String(n)
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/**
 * A first-run draft saved on a screen the flow no longer has resumes at the
 * nearest screen that does. Anything not listed is kept as it is.
 */
const FIRST_RUN_MOVES = {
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
  'photo-demo': 'page-three',
  review: 'plan-ready',
  'sport-demo': 'plan-ready',
  'squeeze-demo': 'handled',
  'feel-demo': 'handled',
  'midworkout-demo': 'handled',
  'rollover-demo': 'learns-moment',
  'tally-demo': 'learns-moment',
  'path-demo': 'projection',
  'proof-demo': 'pledge',
  'value-demo': 'signed',
  paywall: 'paywall-reminder',
  offer: 'paywall-plans',
}
export function firstRunStep(step) {
  if (typeof step === 'string' && step.startsWith('barrier-')) return 'variety'
  return FIRST_RUN_MOVES[step] || step
}

/**
 * Where a step sits in the four chapters: `chapter` 1–4 (5 once all four are
 * done) and `marks` 0–4, the strokes inked in that chapter's tally.
 */
export function inkProgress(step, steps) {
  const bounds = ['page-one', 'page-two', 'page-three', 'signed']
  const at = steps.indexOf(step)
  if (at === -1) return { chapter: 1, marks: 0 }
  let chapter = 1
  let start = 0
  for (const page of bounds) {
    const end = steps.indexOf(page)
    if (end === -1) break
    if (at <= end) {
      // The opener shows a clean group; a stroke is inked as soon as you're past it.
      return { chapter, marks: Math.min(4, Math.ceil(((at - start) / Math.max(1, end - start)) * 4)) }
    }
    chapter += 1
    start = end + 1
  }
  return { chapter: 5, marks: 0 }
}

const GOAL_PHRASE = {
  'Build muscle': 'build muscle',
  'Get stronger': 'get stronger',
  'Lose weight': 'lose weight',
  'General fitness': 'feel fitter',
}
const LEVEL_PHRASE = {
  'Starting out': 'just starting out',
  'Some experience': 'not new to this',
  Experienced: 'experienced',
}
const REASON_PHRASE = {
  lift: 'knowing what to do is the hard part',
  time: 'time is what usually gets in the way',
  places: 'you train in more than one place',
  consistency: 'sticking with it is the hard part',
}

/**
 * A chapter's answers as one sentence. Each part is plain text or an
 * underlined answer `{ answer, step }` that opens that question again.
 */
export function pageOneParts(p) {
  return [
    'You want to ',
    { answer: GOAL_PHRASE[p.goal] || 'feel fitter', step: 'goal' },
    '. You’re ',
    { answer: LEVEL_PHRASE[p.experience] || 'just starting out', step: 'experience' },
    ...(REASON_PHRASE[p.onboardingReason]
      ? [', and ', { answer: REASON_PHRASE[p.onboardingReason], step: 'reason' }, '.']
      : ['.']),
  ]
}

const DURATION = { 15: 'about fifteen minutes', 30: 'half an hour', 45: 'forty-five minutes', 60: 'an hour' }
export const durationPhrase = (p) =>
  p.flexibleTime ? 'as long as you have' : DURATION[p.minutes] || `${p.minutes} minutes`

export function placePhrase(p) {
  const home = p.hasHomeSetup || p.location === 'home'
  if (p.location === 'home') return 'at home'
  if (p.location === 'on-the-go') return home ? 'on the go and at home' : 'wherever you are'
  if (p.location === 'gym') return home ? 'at the gym and at home' : 'at the gym'
  return home ? 'at your place and at home' : 'at your usual place'
}

const TIME_OF_DAY = { morning: 'in the morning', midday: 'around midday', evening: 'in the evening' }

export function pageTwoParts(p, { goalMode, weeklyGoal }) {
  const often = goalMode === 'target' ? `${numberWord(weeklyGoal)} days a week` : 'whenever you’re free'
  const when = TIME_OF_DAY[p.trainingTime]
  return [
    'You’ll train ',
    { answer: often, step: 'rhythm' },
    ', for ',
    { answer: durationPhrase(p), step: 'time' },
    ', ',
    { answer: placePhrase(p), step: 'location' },
    ...(when ? [', mostly ', { answer: when, step: 'when' }, '.'] : ['.']),
  ]
}

const sportName = (id) => SPORTS.find((s) => s.id === id)?.name
export function sportLabel(p) {
  const names = (p.sports || []).map(sportName).filter(Boolean)
  if (!names.length) return null
  return names.length === 1 ? names[0] : `${names[0]} and more`
}
export function areasPhrase(areas = []) {
  const list = areas.map((a) => a.toLowerCase())
  if (!list.length) return null
  if (list.length === 1) return list[0]
  if (list.length === 2) return `${list[0]} and ${list[1]}`
  return `${list[0]}, ${list[1]} and more`
}
const VARIETY_PHRASE = {
  familiar: 'keep the moves familiar',
  balanced: 'add a new move now and then',
  more: 'keep the moves fresh',
}

export function pageThreeParts(p) {
  const clauses = []
  const areas = areasPhrase(p.avoidMuscles)
  if (areas) clauses.push(['go easy on your ', { answer: areas, step: 'comfort' }])
  const sport = sportLabel(p)
  if (sport) clauses.push(['keep you fresh for ', { answer: sport.toLowerCase(), step: 'sports' }])
  clauses.push([{ answer: VARIETY_PHRASE[p.variety] || VARIETY_PHRASE.balanced, step: 'variety' }])
  const parts = ['We’ll ']
  clauses.forEach((clause, i) => {
    if (i > 0) parts.push(i === clauses.length - 1 ? ', and ' : ', ')
    parts.push(...clause)
  })
  parts.push('.')
  return parts
}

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
  const sport = sportLabel(p)
  return [
    goal,
    often,
    areas ? `Easy on your ${areas}` : `Fits ${durationPhrase(p)}`,
    sport ? `Fresh for ${sport.toLowerCase()}` : `Made for ${placePhrase(p)}`,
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

/** The plan in one line on the paywall card. */
export function planSummary(p, { goalMode, weeklyGoal }) {
  const goal = { 'Build muscle': 'More muscle', 'Get stronger': 'Stronger', 'Lose weight': 'Lighter', 'General fitness': 'Fitter' }[p.goal] || 'Fitter'
  const when = { morning: 'mornings', midday: 'lunchtimes', evening: 'evenings' }[p.trainingTime] || 'days'
  const often = goalMode === 'target' ? `${numberWord(weeklyGoal)} ${when} a week` : 'whenever you’re free'
  const areas = areasPhrase(p.avoidMuscles)
  return `${goal}, ${often}${areas ? `, easy on the ${areas}` : ''}.`
}
