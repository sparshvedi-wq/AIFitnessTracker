// Fixes found by simulating months of training through the real engine:
// sets rated easy move the plan forward, the heaviest weights don't freeze it,
// switching units keeps real weights, and the plan, Ask and saving behave over time.
import test from 'node:test'
import assert from 'node:assert/strict'
import { findExercise } from '../src/lib/exercises.js'
import { strengthTarget } from '../src/lib/strength/index.js'
import { exerciseBelief } from '../src/lib/strength/model.js'
import { buildDailyPlan } from '../src/lib/planner.js'
import { bestLifts, bestsIndex } from '../src/lib/workout.js'
import { rebuildRecords } from '../src/lib/workout-history.js'
import { parseRequest } from '../src/lib/assistant/parse.js'
import { CHANGE_TYPES, previewChanges } from '../src/lib/assistant/actions.js'
import { usualDays } from '../src/lib/rhythm.js'
import { makeUser, at } from './helpers/engine-sim.mjs'

const rec = (id, date, exId, sets, extra = {}) => ({
  id,
  date,
  startedAt: at(date, 18),
  endedAt: at(date, 18) + 3600000,
  unit: 'lb',
  kind: 'adaptive',
  exercises: [{ exId, name: findExercise(exId).name, type: findExercise(exId).type, weighted: findExercise(exId).weighted, sets }],
  ...extra,
})
const set = (reps, weight, extra = {}) => ({ kind: 'work', status: 'done', reps, weight, targetReps: reps, targetWeight: weight, ...extra })
const target = (workouts, exId, day, extra = {}) =>
  strengthTarget({ workouts, learning: null, metrics: {}, unit: 'lb', today: day, now: at(day, 18), goal: 'General fitness', experience: 'Some experience', exId, place: 'gym', sizes: [], ...extra })

test('sets rated easy move the next plan forward, never to fewer reps', () => {
  const workouts = rebuildRecords([
    rec('a', '2027-02-22', 'seated-leg-curl', [set(14, 45, { feel: 'easy' }), set(13, 45), set(13, 45)]),
    rec('b', '2027-03-04', 'seated-leg-curl', [set(13, 45, { feel: 'easy' }), set(14, 45, { feel: 'easy' }), set(14, 45, { feel: 'easy' })]),
  ])
  const next = target(workouts, 'seated-leg-curl', '2027-03-09')
  assert.ok(next.weight > 45 || next.reps > 13, `steps up after easy sets (got ${next.weight} × ${next.reps}, ${next.code})`)
  assert.notEqual(next.code, 'reps-down')
})

test('at the heaviest dumbbell, reps keep rising past the range instead of freezing', () => {
  const sizes = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50]
  const easy = (n) => set(n, 50, { feel: 'easy', reserve: 8 })
  const workouts = rebuildRecords([
    rec('a', '2027-01-04', 'db-bench', [easy(11), easy(11), easy(11)], { location: 'home' }),
    rec('b', '2027-01-07', 'db-bench', [easy(11), easy(11), easy(11)], { location: 'home' }),
  ])
  const next = target(workouts, 'db-bench', '2027-01-10', { goal: 'Get stronger', place: 'home', sizes })
  assert.equal(next.weight, 50)
  assert.ok(next.reps > 11, `more reps at the ceiling (got ${next.reps})`)
  assert.ok(next.reps <= 20)
  assert.ok(next.flags.includes('at-ceiling'))
})

test('after switching to kg, plans use real kg weights, not converted pounds', () => {
  const lb = [set(10, 80), set(10, 80), set(10, 80)]
  const workouts = rebuildRecords([rec('a', '2027-01-04', 'db-bench', lb), rec('b', '2027-01-07', 'db-bench', lb)])
  const next = target(workouts, 'db-bench', '2027-01-10', { unit: 'kg' })
  assert.ok(Number.isFinite(next.weight))
  assert.ok(Math.abs(next.weight * 2 - Math.round(next.weight * 2)) < 1e-9, `on the kg grid (got ${next.weight})`)
})

test('a cached strength belief matches a fresh one and follows new history', () => {
  const workouts = rebuildRecords([rec('a', '2027-01-04', 'leg-press', [set(10, 200), set(10, 200)])])
  const args = { workouts, exId: 'leg-press', def: findExercise('leg-press'), unit: 'lb', today: '2027-01-05', now: at('2027-01-05', 18), experience: 'Some experience', learning: null }
  const first = exerciseBelief(args)
  assert.equal(exerciseBelief({ ...args, now: args.now + 60000 }), first, 'same history: reused')
  assert.deepEqual(exerciseBelief({ ...args, workouts: [...workouts] }).state, first.state, 'same answer when rebuilt')
  const more = rebuildRecords([...workouts, rec('b', '2027-01-05', 'leg-press', [set(10, 230), set(10, 230)])], workouts)
  assert.notEqual(exerciseBelief({ ...args, workouts: more, now: at('2027-01-05', 20) }).state.x[0], first.state.x[0], 'new history: updated')
})

test('records rebuilt incrementally match bests read from all earlier workouts', () => {
  const workouts = []
  for (let i = 0; i < 30; i++)
    workouts.push(rec(`w${i}`, `2027-01-${String(i + 1).padStart(2, '0')}`, i % 3 ? 'db-bench' : 'leg-press', [set(8 + (i % 4), 20 + i * 2), set(10, 15 + i)], i === 12 ? { unit: 'kg' } : {}))
  const rebuilt = rebuildRecords(workouts)
  const index = bestsIndex()
  for (let i = 0; i < rebuilt.length; i++) {
    for (const exId of ['db-bench', 'leg-press']) assert.deepEqual(index.best(exId, 'lb', undefined), bestLifts(rebuilt.slice(0, i), exId, 'lb', undefined))
    index.add(rebuilt[i])
  }
  assert.ok(rebuilt.some((w) => w.records.length), 'records are found')
})

test('"is back" is said only after an exercise was missing for two sessions', () => {
  const state = makeUser({ goal: 'Build muscle', experience: 'Some experience', location: 'gym', minutes: 45, baseline: { status: 'skipped', at: 0 } })
  let s = state
  const dates = ['2027-01-04', '2027-01-06', '2027-01-08', '2027-01-11', '2027-01-13']
  for (const d of dates) {
    const plan = buildDailyPlan(s, { today: d, now: at(d, 18) })
    if (plan.decision?.headline?.code === 'learned-preference') {
      const name = plan.decision.headline.text.split(' is back')[0]
      const recent = s.workouts.slice(-2).flatMap((w) => w.exercises.map((e) => e.name))
      assert.ok(!recent.includes(name), `${name} was not in the last two sessions`)
    }
    s = { ...s, workouts: rebuildRecords([...s.workouts, { ...rec(d, d, plan.items[0].exId, [set(10, 50), set(10, 50)]) }], s.workouts) }
  }
})

test('short sessions use most of their time', () => {
  const s = makeUser({ goal: 'Lose weight', experience: 'Starting out', location: 'gym', minutes: 20, baseline: { status: 'skipped', at: 0 } })
  for (const minutes of [20, 30]) {
    const plan = buildDailyPlan(s, { today: '2027-01-04', now: at('2027-01-04', 18), minutes })
    assert.ok(plan.estimatedSeconds >= minutes * 60 * 0.8, `${minutes} min planned at ${Math.round(plan.estimatedSeconds / 60)}`)
    assert.ok(plan.estimatedSeconds <= minutes * 60 * 1.05)
  }
})

test('heavy compound lifts for an area are not planned again the day after hard work', () => {
  let s = makeUser({ goal: 'Get stronger', experience: 'Experienced', location: 'gym', minutes: 60, baseline: { status: 'skipped', at: 0 } })
  const hard = (w) => set(5, w, { feel: 'good' })
  s = { ...s, workouts: rebuildRecords([
    rec('a', '2027-01-04', 'back-squat', [hard(275), hard(275), hard(275), hard(275)]),
  ]) }
  const next = buildDailyPlan(s, { today: '2027-01-05', now: at('2027-01-05', 18) })
  assert.ok(!next.items.some((i) => ['back-squat', 'front-squat', 'barbell-split-squat', 'leg-press', 'hack-squat'].includes(i.exId)), next.items.map((i) => i.exId).join(','))
  const later = buildDailyPlan(s, { today: '2027-01-07', now: at('2027-01-07', 18) })
  assert.ok(later.items.length > 0)
})

test('Ask understands pain, soreness, tiredness, skipping an area and tomorrow', () => {
  const context = { today: '2027-01-04', places: [{ id: 'gym', name: 'Gym' }], planIds: ['leg-press', 'lat-pulldown', 'db-bench'], workoutIds: [], historyIds: [], custom: [] }
  const intents = (q) => parseRequest(q, context).intents
  assert.deepEqual(intents('my knee hurts'), [{ type: 'plan.body', args: { pain: ['Legs'] } }])
  assert.deepEqual(intents('I hurt my shoulder'), [{ type: 'plan.body', args: { pain: ['Shoulders'] } }])
  assert.deepEqual(intents('my legs are sore'), [{ type: 'plan.body', args: { sore: ['Legs'] } }])
  assert.deepEqual(intents('skip leg day'), [{ type: 'plan.body', args: { pain: ['Legs'], avoid: true } }])
  assert.deepEqual(intents('feeling tired'), [{ type: 'plan.energy', args: { energy: 'low' } }])
  assert.deepEqual(intents('feeling sick'), [{ type: 'plan.energy', args: { unwell: true } }])
  assert.deepEqual(intents('what should I do tomorrow?'), [{ type: 'plan.tomorrow', args: {} }])
  assert.deepEqual(intents('skip the leg press'), [{ type: 'exercise.replace', args: { exId: 'leg-press' } }], 'an exercise name wins over an area')
  assert.deepEqual(intents('no more lat pulldown'), [{ type: 'exercise.replace', args: { exId: 'lat-pulldown' } }])

  const s = makeUser({ goal: 'Build muscle', experience: 'Some experience', location: 'gym', minutes: 45, baseline: { status: 'skipped', at: 0 } })
  const now = at('2027-01-04', 18)
  const knee = previewChanges(s, intents('my knee hurts').filter((i) => CHANGE_TYPES.includes(i.type)), { today: '2027-01-04', now })
  assert.deepEqual(knee.readinessAfter.pain, ['Legs'])
  assert.equal(knee.diff.painReported, true)
  assert.ok(!knee.plan.items.some((i) => findExercise(i.exId)?.muscle === 'Legs'), 'legs left out today')
  const tired = previewChanges(s, intents('feeling tired').filter((i) => CHANGE_TYPES.includes(i.type)), { today: '2027-01-04', now })
  assert.equal(tired.readinessAfter.energy, 'low')
})

test('usual days count training days, not sessions', () => {
  const doubled = ['2026-11-03', '2026-11-03', '2026-11-10', '2026-11-10', '2026-11-17', '2026-11-17', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08']
  assert.deepEqual(usualDays(doubled), [])
})
