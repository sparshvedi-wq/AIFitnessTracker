// One estimator for how long planned work takes: set work, per-side reps,
// rests, equipment setup and moving between exercises. Plans are fitted to
// the requested minutes with this estimate; rests are never cut below the
// minimum useful rest to make time.
import { metaOf } from '../catalog/index.js'
import { TIMING } from './config.js'

const setupSeconds = (meta) => (meta?.setupSec ?? 15) + TIMING.itemTransitionSec

export function setWorkSeconds(item, meta = metaOf(item.exId)) {
  if (item.sec) return item.sec
  const perSide = item.unilateral ?? meta?.perSide ?? false
  return (item.reps || 10) * (meta?.tempo || TIMING.repSec) * (perSide ? 2 : 1)
}

/**
 * Seconds for one planned item, including its setup and the move to the next.
 * Rest is counted after every set (the rest after an exercise's last set is
 * the break before the next one), so the estimate does not depend on order.
 */
export function itemSeconds(item) {
  const meta = metaOf(item.exId)
  const sets = Math.max(1, item.sets || 1)
  const work = setWorkSeconds(item, meta) + TIMING.setOverheadSec
  return setupSeconds(meta) + sets * (work + (item.restSec || 0))
}

/** Seconds one more set of this item would add. */
export function extraSetSeconds(item) {
  return setWorkSeconds(item) + TIMING.setOverheadSec + (item.restSec || 0)
}

export function planSeconds(items) {
  return items.reduce((sum, item) => sum + itemSeconds(item), 0)
}

function pendingTiming(exercise) {
  const item = {
    exId: exercise.exId,
    restSec: exercise.restSec,
    unilateral: exercise.unilateral,
  }
  const setup = exercise.sets.some((set) => set.status === 'done')
    ? 0
    : setupSeconds(metaOf(exercise.exId))
  const costOf = (set) => extraSetSeconds({
    ...item,
    reps: set.reps ?? exercise.sets[0]?.reps,
    sec: exercise.type === 'time' ? set.sec || 30 : null,
  })
  return { setup, costOf }
}

/** Fit unfinished sets without keeping a warm-up for work that can't fit. */
function fitPendingSets(exercise, budget) {
  const { setup, costOf } = pendingTiming(exercise)
  const pending = exercise.sets.filter((set) => set.status === 'todo')
  const warmups = pending.filter((set) => set.kind === 'warmup')
  const firstWork = pending.find((set) => set.kind !== 'warmup')
  const fitsWarmupAndWork = !warmups.length || (
    firstWork && setup + warmups.reduce((sum, set) => sum + costOf(set), 0) + costOf(firstWork) <= budget
  )
  let kept = 0
  let cut = 0
  const sets = exercise.sets.map((set) => {
    if (set.status !== 'todo') return set
    const cost = costOf(set) + (kept ? 0 : setup)
    if (fitsWarmupAndWork && cost <= budget) {
      budget -= cost
      kept++
      return set
    }
    cut++
    return { ...set, status: 'skipped' }
  })
  return { sets, kept, cut, budget }
}

export function fitWorkoutSets(exercises, budget, circuitOrder = null) {
  if (!circuitOrder) {
    return exercises.map((exercise) => {
      const fitted = fitPendingSets(exercise, budget)
      budget = fitted.budget
      return fitted
    })
  }

  // Keep a prefix in the order the user will actually do the circuit.
  const timing = exercises.map(pendingTiming)
  const kept = exercises.map(() => new Set())
  for (const { ex, set } of circuitOrder) {
    const entry = exercises[ex].sets[set]
    if (entry.status !== 'todo') continue
    const { setup, costOf } = timing[ex]
    const cost = costOf(entry) + (kept[ex].size ? 0 : setup)
    if (cost > budget) break
    budget -= cost
    kept[ex].add(set)
  }
  return exercises.map((exercise, ex) => {
    const hasWork = [...kept[ex]].some((i) => exercise.sets[i].kind !== 'warmup')
    let cut = 0
    const sets = exercise.sets.map((set, i) => {
      if (set.status !== 'todo' || (kept[ex].has(i) && (hasWork || set.kind !== 'warmup'))) return set
      cut++
      return { ...set, status: 'skipped' }
    })
    return { sets, cut }
  })
}
