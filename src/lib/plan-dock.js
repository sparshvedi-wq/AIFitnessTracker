// What the workout under each setup question says about the answers so far.
import { resolvePlace } from './places.js'
import { SPORTS } from './sports.js'

/** Setup questions that show the workout under them. */
export const DOCK_STEPS = [
  'goal',
  'physique',
  'experience',
  'time',
  'location',
  'home',
  'equipment',
  'home-loads',
  'movement',
  'comfort',
  'sports',
  'sport-choice',
  'priority',
  'variety',
]

const PLACE_STEPS = ['location', 'home', 'equipment', 'home-loads', 'movement']
const SPORT_STEPS = ['sports', 'sport-choice', 'priority']

/**
 * Short chips for the answers given so far, in question order; the one this
 * question sets is lit. Questions not reached yet get no chip, so nothing
 * reads as an answer the person never gave.
 */
export function dockChips(step, p) {
  const at = DOCK_STEPS.indexOf(step)
  const reached = (first) => at >= DOCK_STEPS.indexOf(first)
  const place =
    p.location === 'on-the-go' ? 'On the go' : p.hasHomeSetup && p.location !== 'home' ? 'Gym + home' : resolvePlace(p, p.location)?.name || 'Gym'
  const sport = p.sports?.length
    ? `${SPORTS.find((s) => s.id === p.sports[0])?.name || 'Sport'}${p.sports.length > 1 ? ` +${p.sports.length - 1}` : ''}`
    : p.wantsSport
      ? 'A sport'
      : 'No sport'
  const avoid = p.avoidMuscles?.length
    ? `Easy on ${p.avoidMuscles.length === 1 ? p.avoidMuscles[0].toLowerCase() : `${p.avoidMuscles.length} areas`}`
    : 'Nothing to avoid'
  const chips = [
    { id: 'goal', from: 'goal', text: p.goal === 'General fitness' ? 'Feel fitter' : p.goal, on: ['goal', 'physique'].includes(step) },
    { id: 'experience', from: 'experience', text: p.experience, on: step === 'experience' },
    { id: 'time', from: 'time', text: p.flexibleTime ? 'Any length' : `${p.minutes} min`, on: step === 'time' },
    { id: 'place', from: 'location', text: place, on: PLACE_STEPS.includes(step) },
    { id: 'comfort', from: 'comfort', text: avoid, on: step === 'comfort' },
    { id: 'sport', from: 'sports', text: sport, on: SPORT_STEPS.includes(step) },
    {
      id: 'variety',
      from: 'variety',
      text: { familiar: 'Familiar moves', balanced: 'New move now and then', more: 'Fresh moves' }[p.variety],
      on: step === 'variety',
    },
  ]
  return chips.filter((c) => c.text && reached(c.from))
}
