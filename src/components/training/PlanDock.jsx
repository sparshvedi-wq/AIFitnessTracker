// The workout under each setup question: the real planner's first session
// for the answers so far, rebuilt as each answer changes. Nothing is saved.
import { useMemo } from 'react'
import { onboardingDemoPlan } from '../../lib/onboarding-demo.js'
import { dockChips } from '../../lib/plan-dock.js'
import { Thumb } from './story-kit.jsx'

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
