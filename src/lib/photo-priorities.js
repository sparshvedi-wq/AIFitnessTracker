// What a photo review rated, ready for the onboarding slides and the plan.
// Every number shown comes from the review itself: the tally marks are the
// level the review gave each area (steady 1, more 2, most 3), never filler.
import { PRIORITY_PHOTO_AREA } from './engine/photo-focus.js'
import { bandOf } from './ending.js'

export const PRIORITY_AREAS = [
  ['shoulders', 'Shoulders'],
  ['chest', 'Chest'],
  ['upperBack', 'Upper back'],
  ['biceps', 'Biceps'],
  ['triceps', 'Triceps'],
  ['core', 'Core'],
  ['lowerBack', 'Lower back'],
  ['glutes', 'Glutes'],
  ['quads', 'Quads'],
  ['hamstrings', 'Hamstrings'],
  ['calves', 'Calves'],
]
export const PRIORITY_GROUPS = [
  ['Upper body', ['shoulders', 'chest', 'upperBack', 'biceps', 'triceps']],
  ['Middle', ['core', 'lowerBack']],
  ['Lower body', ['glutes', 'quads', 'hamstrings', 'calves']],
]
const LEVEL = { steady: 1, more: 2, most: 3 }
export const areaLabel = (id) => PRIORITY_AREAS.find(([a]) => a === id)?.[1] || id

/** The ratings in a review, or null when it has none to show. */
export function priorityLevels(review) {
  const rated = review?.areaPriorities
  if (!rated || typeof rated !== 'object') return null
  const levels = {}
  for (const [id] of PRIORITY_AREAS) {
    const level = LEVEL[rated[id]]
    if (!level) return null
    levels[id] = level
  }
  return levels
}

/**
 * The two areas the plan leans into most, then everything else in the order
 * people read it. Ties go to what the review also suggested, then to the
 * fixed order above, so the same review always reads the same way.
 */
export function rankPriorities(review) {
  const levels = priorityLevels(review)
  if (!levels) return null
  const suggested = new Set((review.suggestedFocus || []).map((f) => f?.area))
  const order = PRIORITY_AREAS.map(([id], i) => ({
    id,
    level: levels[id],
    hint: suggested.has(PRIORITY_PHOTO_AREA[id]) ? 1 : 0,
    i,
  })).sort((a, b) => b.level - a.level || b.hint - a.hint || a.i - b.i)
  const top = order
    .filter((a) => a.level >= 2)
    .slice(0, 2)
    .map((a) => a.id)
  return {
    levels,
    top,
    rest: PRIORITY_AREAS.map(([id]) => id).filter((id) => !top.includes(id)),
  }
}

/**
 * The plan areas this review asks for, strongest first. Approving them on the
 * last slide is what lets the plan lean in (engine/photo-focus.js).
 */
export function focusFromPriorities(review) {
  const levels = priorityLevels(review)
  if (!levels) return []
  const best = {}
  for (const [id, level] of Object.entries(levels)) {
    const area = PRIORITY_PHOTO_AREA[id]
    if (level >= 2) best[area] = Math.max(best[area] || 0, level)
  }
  return Object.keys(best).sort((a, b) => best[b] - best[a])
}

/* ── Words, by who they are ───────────────────────────────────────── */

const LOWER = ['glutes', 'quads', 'hamstrings', 'calves']
const BIG = ['glutes', 'quads', 'hamstrings', 'upperBack', 'chest']
const GOAL = { 'Build muscle': 'muscle', 'Get stronger': 'strength', 'Lose weight': 'weight' }

// The second slide has its own lines, so two leg areas never read the same.
function everyday(area, rank = 0) {
  if (LOWER.includes(area)) return rank ? 'For balance and a sure step.' : 'For stairs and steady steps.'
  if (['core', 'lowerBack'].includes(area))
    return rank ? 'For getting up and down with ease.' : 'For bending and lifting with ease.'
  return rank ? 'For lifting bags and reaching shelves.' : 'For carrying and reaching with ease.'
}

/**
 * What the first two slides say. Age sets the tone, the goal sets the why, and
 * a weight-loss goal keeps lower-body work easy on the knees. Nothing here
 * says an area is small, weak or behind.
 */
export function priorityWords(profile, area, rank) {
  const goal = GOAL[profile.goal] || 'fit'
  const band = profile.exactAge ? bandOf(profile.exactAge) : profile.ageBand || '18'
  const knees = goal === 'weight' && LOWER.includes(area) ? ' Easy on your knees.' : ''
  if (band === '60')
    return rank === 0
      ? { line: 'Your plan looks after this first.', sub: everyday(area) }
      : { line: 'Then this.', sub: `${everyday(area, 1)} A little each week.` }
  if (rank === 0) {
    const sub = {
      muscle: 'A bit more every week, to build muscle faster.',
      strength: band === '45' ? 'To lift more and stand taller.' : 'More of your heavy work goes here.',
      weight: BIG.includes(area)
        ? `Big muscles do the most work.${knees}`
        : `Steady work here, every week.${knees}`,
      fit: 'A bit more each week, so you feel it sooner.',
    }[goal]
    return { line: 'Your plan leans in here.', sub }
  }
  const sub = {
    muscle: 'Extra work, woven into your week.',
    strength: band === '45' ? 'Warmed up well, built up steadily.' : 'Built up week by week.',
    weight: `A steady base for everything else.${knees}`,
    fit: 'A little extra, every week.',
  }[goal]
  return { line: 'Then here.', sub }
}

/**
 * The last slide's line. `extra` is how many of the rest were rated "more":
 * only those get anything added, so the words only promise that.
 */
export function restWords(profile, extra = 0) {
  const band = profile.exactAge ? bandOf(profile.exactAge) : profile.ageBand || '18'
  if (!extra)
    return band === '60' ? 'The rest stay looked after, every week.' : 'The rest stay steady in your plan.'
  if (band === '60') return 'Two marks get a little extra care.'
  return profile.goal === 'Lose weight'
    ? 'Two marks get a little extra, at your pace.'
    : 'Two marks get a little extra.'
}
