// Today's plan, worked out once per saved state and asked for by more than
// one screen: Home and Train show the same plan, and switching tabs used to
// work it out again each time. The state is replaced on every change, so a
// plan here is never older than the state it came from.
import { buildDailyPlan } from './planner.js'

const plans = new WeakMap()
const DEV = Boolean(import.meta.env?.DEV)

/** Same as buildDailyPlan(state, options); options must be plain data. */
export function dailyPlanFor(state, options) {
  // Without a fixed time the plan depends on the clock, so it isn't kept.
  if (!state || !Number.isFinite(options?.now)) return buildDailyPlan(state, options)
  const key = JSON.stringify(options)
  let byOptions = plans.get(state)
  if (!byOptions) plans.set(state, (byOptions = new Map()))
  const kept = byOptions.get(key)
  // In development, a screen that changed a shared plan is reported (and
  // given a fresh one), so sharing never hides a bug.
  if (kept && (!DEV || JSON.stringify(kept.plan) === kept.copy)) return kept.plan
  if (kept) console.error('A shared plan was changed after it was made.')
  // A few clock ticks' worth is plenty; older ones are never asked for again.
  if (!kept && byOptions.size >= 4) byOptions.delete(byOptions.keys().next().value)
  const plan = buildDailyPlan(state, options)
  byOptions.set(key, { plan, copy: DEV ? JSON.stringify(plan) : null })
  return plan
}
