// The cards under today's workout on Home. They follow the setup answers until
// someone picks their own in Your Home.
import { profileOf } from './planner.js'
import { displayOf } from './preferences.js'

export const HOME_CARDS = [
  ['muscles', 'Muscles'],
  ['workouts', 'Workouts'],
  ['lift', 'Best lift'],
  ['weight', 'Weight'],
  ['minutes', 'Minutes'],
  ['quick', 'Quick workout'],
  ['warmup', 'Warm-up'],
  ['place', 'Where you train'],
]
const IDS = HOME_CARDS.map(([id]) => id)
export const isHomeCards = (value) =>
  Array.isArray(value) && value.length <= IDS.length && value.every((id) => IDS.includes(id))

/** Body weight is never offered to anyone under 18, or with body numbers hidden. */
export const showsWeight = (state) =>
  !displayOf(state).metricLight && !['under-13', '13-17'].includes(profileOf(state).ageGroup)

export const cardChoices = (state) => HOME_CARDS.filter(([id]) => id !== 'weight' || showsWeight(state))

/** Two cards from their answers: one for the goal, one for what gets in the way. */
export function answersCards(state) {
  const p = profileOf(state)
  const goal =
    {
      'Build muscle': 'muscles',
      'Get stronger': 'lift',
      'Lose weight': showsWeight(state) ? 'weight' : 'minutes',
    }[p.goal] || 'minutes'
  const reason = { time: 'quick', places: 'place', consistency: 'workouts', lift: 'workouts' }[
    p.onboardingReason
  ]
  return [goal, reason || (p.sports?.length ? 'warmup' : 'workouts')]
}

export function homeCards(state) {
  const own = displayOf(state).cards
  const allowed = cardChoices(state).map(([id]) => id)
  return isHomeCards(own) ? [...new Set(own)].filter((id) => allowed.includes(id)) : answersCards(state)
}
