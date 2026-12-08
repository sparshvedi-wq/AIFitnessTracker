// The speed-ups keep results the same: a kept plan is the plan the planner
// would make, and a remembered similarity is the one it would work out again.
import test from 'node:test'
import assert from 'node:assert/strict'
import { scenario } from './helpers/scenarios.mjs'
import { buildDailyPlan } from '../src/lib/planner.js'
import { dailyPlanFor } from '../src/lib/plan-cache.js'
import { similarity } from '../src/lib/strength/library.js'
import { allMeta } from '../src/lib/catalog/index.js'
import { loadGrid } from '../src/lib/strength/loads.js'

test('a kept plan matches a freshly made one, and is reused only for the same state and options', () => {
  for (let seed = 0; seed < 12; seed++) {
    const { state, options } = scenario(seed)
    const kept = dailyPlanFor(state, options)
    assert.deepEqual(kept, buildDailyPlan(state, options))
    assert.equal(dailyPlanFor(state, { ...options }), kept)
    // Any change to the state is a new object, so it gets a new plan.
    const changed = { ...state }
    assert.notEqual(dailyPlanFor(changed, options), kept)
    assert.deepEqual(dailyPlanFor(changed, options), kept)
    const later = { ...options, now: options.now + 3600_000 }
    assert.deepEqual(dailyPlanFor(state, later), buildDailyPlan(state, later))
  }
})

test('plans without a fixed time are never kept', () => {
  const { state, options } = scenario(3)
  const { now: _now, ...loose } = options
  assert.notEqual(dailyPlanFor(state, loose), dailyPlanFor(state, loose))
})

test('a remembered similarity is the same answer every time', () => {
  const ids = allMeta()
    .filter((m) => m.reviewed && m.kinds.includes('strength'))
    .slice(0, 25)
    .map((m) => m.id)
  for (const a of ids)
    for (const b of ids) {
      const first = similarity(a, b)
      assert.deepEqual({ ...similarity(a, b) }, { ...first })
      assert.ok(first.score >= 0 && first.score <= 1)
    }
  assert.deepEqual({ ...similarity('no-such-move', ids[0]) }, { score: 0, muscles: 0, joints: 0, pattern: false, equipment: false })
})

test('load steps between two weights stay sorted and unique, logged odd weights included', () => {
  const cases = [
    { load: 'hand', unit: 'lb' },
    { load: 'hand', unit: 'lb', used: [12.5, 22.5, 25] },
    { load: 'hand', unit: 'kg', sizes: [4, 8, 12] },
    { load: 'bar', unit: 'kg', used: [7.5, 31.25] },
    { load: 'stack', unit: 'lb', used: [62.5], max: 200 },
  ]
  for (const options of cases) {
    const grid = loadGrid(options)
    for (const [from, to] of [[0, 1000], [10, 30], [30, 10], [22.5, 22.5]]) {
      const steps = grid.between(from, to)
      assert.deepEqual(steps, [...new Set(steps)].sort((x, y) => x - y))
      for (const v of options.used || []) if (v >= Math.min(from, to) && v <= Math.max(from, to) && v <= (options.max ?? Infinity) && !(options.sizes || []).length) assert.ok(steps.includes(v))
    }
  }
})
