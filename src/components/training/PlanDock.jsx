// The workout under each setup question: the real planner's first session
// for the answers so far, rebuilt as each answer changes. Nothing is saved.
import { useMemo } from 'react'
import { onboardingDemoPlan } from '../../lib/onboarding-demo.js'
import { resolvePlace } from '../../lib/places.js'
import { SPORTS } from '../../lib/sports.js'
import { Thumb } from './story-kit.jsx'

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

/** Short chips for the answers so far; the one this question sets is lit. */
export function dockChips(step, p) {
  const place =
    p.location === 'on-the-go' ? 'On the go' : p.hasHomeSetup && p.location !== 'home' ? 'Gym + home' : resolvePlace(p, p.location)?.name || 'Gym'
  const chips = [
    { id: 'goal', text: p.goal === 'General fitness' ? 'Feel fitter' : p.goal, on: ['goal', 'physique'].includes(step) },
    { id: 'experience', text: p.experience, on: step === 'experience' },
    { id: 'time', text: p.flexibleTime ? 'Any length' : `${p.minutes} min`, on: step === 'time' },
    { id: 'place', text: place, on: PLACE_STEPS.includes(step) },
  ]
  if (step === 'comfort' || p.avoidMuscles?.length)
    chips.push({ id: 'comfort', text: p.avoidMuscles?.length ? `Easy on ${p.avoidMuscles.length === 1 ? p.avoidMuscles[0].toLowerCase() : `${p.avoidMuscles.length} areas`}` : 'Nothing to avoid', on: step === 'comfort' })
  if (SPORT_STEPS.includes(step) || p.sports?.length)
    chips.push({
      id: 'sport',
      text: p.sports?.length ? SPORTS.find((s) => s.id === p.sports[0])?.name || 'Sport' : 'No sport',
      on: SPORT_STEPS.includes(step),
    })
  if (step === 'variety')
    chips.push({ id: 'variety', text: { familiar: 'Familiar moves', balanced: 'New move now and then', more: 'Fresh moves' }[p.variety] || 'Variety', on: true })
  return chips.filter((c) => c.text)
}

export default function PlanDock({ state, profile, today, now, step }) {
  const plan = useMemo(() => {
    try {
      return onboardingDemoPlan(state, profile, { today, now })
    } catch {
      return null
    }
  }, [state, profile, today, now])
  if (!plan?.moves?.length) return null
  const shown = plan.moves.slice(0, 3)
  const more = plan.moves.length - shown.length
  return (
    <section className="plan-dock" aria-label="Your first workout so far">
      <div className="plan-dock-head">
        <span>Your first workout</span>
        <b>
          {plan.moves.length} moves · {plan.estimatedMinutes} min
        </b>
      </div>
      <div className="plan-dock-chips">
        {dockChips(step, profile).map((c) => (
          <span key={c.id} className={c.on ? 'is-on' : ''}>
            {c.text}
          </span>
        ))}
      </div>
      <div className="plan-dock-moves" aria-live="polite">
        {shown.map((m) => (
          <div key={m.exId} className="plan-dock-move">
            <Thumb src={m.image} />
            <span className="plan-dock-name">{m.name}</span>
            <span className="plan-dock-detail">{m.reps ? `${m.sets} × ${m.reps}` : `${m.sets} ${m.sets === 1 ? 'set' : 'sets'}`}</span>
          </div>
        ))}
        {more > 0 && <span className="plan-dock-more">+ {more} more</span>}
      </div>
    </section>
  )
}
