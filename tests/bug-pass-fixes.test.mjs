// Fixes from the December 2026 bug pass: Undo takes back a set's answer and
// its re-plan, body weights accept a decimal comma, and record labels survive
// switching units.
import test from 'node:test'
import assert from 'node:assert/strict'
import { findExercise } from '../src/lib/exercises.js'
import { buildSession, completeSet, undoLastSet } from '../src/lib/workout.js'
import { rebuildRecords, switchUnits } from '../src/lib/workout-history.js'
import { convertWeight } from '../src/lib/units.js'
import { mergeBrowserEdits } from '../src/lib/browser-save.js'
import { bodyWeightLimits, readBodyWeight } from '../src/lib/starting-profile.js'
import { applyManualEntry, feelPrompt, liveContext, logSet, recordFeel } from '../src/lib/strength/session.js'

const DAY = 86400000
const at = (date, hour = 18, minute = 0) =>
  new Date(`${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`).getTime()
const day = (i) => new Date(Date.UTC(2026, 8, 1) + i * DAY).toISOString().slice(0, 10)
const workout = (id, date, exId, sets) => {
  const def = findExercise(exId)
  return {
    id,
    date,
    startedAt: at(date),
    endedAt: at(date) + 3600000,
    unit: 'lb',
    kind: 'adaptive',
    exercises: [{ exId, name: def.name, type: def.type, weighted: def.weighted, sets }],
  }
}
const set = (reps, weight, extra = {}) => ({ kind: 'work', reps, weight, targetReps: reps, ...extra })
const history = (exId, n) => Array.from({ length: n }, (_, i) => workout(`${exId}-${i}`, day(i * 2), exId, [set(10, 50, { feel: 'good' }), set(10, 50), set(10, 50)]))
const ctxFor = (workouts) =>
  liveContext({ workouts, learning: null, unit: 'lb', now: at(day(20), 17, 30), today: day(20), goal: 'Build muscle', experience: 'Some experience', readiness: {}, sizes: [] })
const liveSession = (exId) => {
  const session = buildSession(
    { id: 'r', lockedTargets: true, items: [{ exId, sets: 3, reps: 10, weight: 50, restSec: 60, repRange: [8, 12], targetRir: 2 }] },
    { now: at(day(20), 17) },
  )
  const first = session.exercises[0].sets.findIndex((s) => s.kind !== 'warmup')
  return { ...session, phase: 'work', startedAt: at(day(20), 17), cursor: { ex: 0, set: first } }
}
const stateWith = (extra) => ({ settings: { weightUnit: 'lb', training: {} }, metrics: {}, routines: [], workouts: [], activeWorkout: null, ...extra })

// ── Undo ────────────────────────────────────────────────────────────────

test('undo takes back an "easy, 8 or more" answer and the heavier sets it planned', () => {
  const ctx = ctxFor(history('db-bench', 4))
  const session = liveSession('db-bench')
  const logged = logSet(session, ctx, at(day(20), 17, 40))
  const c = logged.lastLogged
  const easy = recordFeel(logged, c, 'easy', ctx, 8)
  const next = (s) => s.exercises[0].sets.find((x, j) => j > c.set && x.status === 'todo')
  assert.ok(next(easy).weight > next(session).weight, 'the answer raised the next set (the case seen in the app)')

  const undone = undoLastSet(easy, at(day(20), 17, 42))
  assert.deepEqual(undone.exercises, session.exercises, 'the plan is exactly as it was before the set was logged')
  assert.deepEqual(undone.cursor, c)
  assert.equal(undone.lastLogged, null)
  assert.equal(undone.beforeLog, null)
  // Logged again, the set is asked about again.
  assert.ok(feelPrompt(completeSet(undone, at(day(20), 17, 43))))
})

test('undo keeps numbers typed after the set was logged', () => {
  const ctx = ctxFor(history('db-bench', 4))
  const logged = logSet(liveSession('db-bench'), ctx, at(day(20), 17, 40))
  const c = logged.lastLogged
  const easy = recordFeel(logged, c, 'easy', ctx, 8)
  const typedAt = { ex: 0, set: c.set + 1 }
  const typed = applyManualEntry(easy, typedAt, { weight: 45 })
  const undone = undoLastSet(typed, at(day(20), 17, 42))
  const sets = undone.exercises[0].sets
  assert.equal(sets[typedAt.set].weight, 45)
  assert.equal(sets[typedAt.set].manual, true)
  assert.equal(sets[c.set].status, 'todo')
  assert.equal(sets[c.set].feel, undefined, 'the answer goes with the log')
  assert.equal(sets[c.set].reserve, undefined)
})

test('undo after switching units restores the earlier plan in the new unit', () => {
  const ctx = ctxFor(history('db-bench', 4))
  const session = liveSession('db-bench')
  const easy = recordFeel(logSet(session, ctx, at(day(20), 17, 40)), { ex: 0, set: session.cursor.set }, 'easy', ctx, 8)
  const kg = switchUnits(stateWith({ activeWorkout: easy }), 'kg').activeWorkout
  const undone = undoLastSet(kg, at(day(20), 17, 42))
  undone.exercises[0].sets.forEach((s, j) => {
    const before = session.exercises[0].sets[j]
    assert.ok(Math.abs(s.weight - convertWeight(before.weight, 'lb', 'kg')) < 1e-9, `set ${j}: ${s.weight} kg`)
  })
})

test('an undone set without a saved plan (older sessions) still loses its answer', () => {
  const ctx = ctxFor(history('db-bench', 4))
  const logged = logSet(liveSession('db-bench'), ctx, at(day(20), 17, 40))
  const easy = recordFeel(logged, logged.lastLogged, 'easy', ctx, 8)
  const undone = undoLastSet({ ...easy, beforeLog: undefined }, at(day(20), 17, 42))
  const back = undone.exercises[0].sets[logged.lastLogged.set]
  assert.equal(back.status, 'todo')
  assert.equal(back.feel, undefined)
})

// ── Body weight ─────────────────────────────────────────────────────────

test('a typed body weight accepts a decimal comma and stays within 10–500 kg', () => {
  assert.equal(readBodyWeight('70,5', 'kg'), 70.5)
  assert.equal(readBodyWeight(' 70.5 ', 'kg'), 70.5)
  assert.equal(readBodyWeight('155,4', 'lb'), 155.4)
  assert.equal(readBodyWeight('705', 'kg'), null, 'the value a dropped comma used to save')
  assert.equal(readBodyWeight('1103', 'lb'), null)
  assert.equal(readBodyWeight('22', 'lb'), null)
  assert.equal(readBodyWeight('23', 'lb'), 23)
  for (const bad of ['', '7a', '70,5,1', '-70', '1e2', '.5']) assert.equal(readBodyWeight(bad, 'kg'), null, bad)
  assert.deepEqual(bodyWeightLimits('kg'), { min: 10, max: 500 })
  assert.deepEqual(bodyWeightLimits('lb'), { min: 23, max: 1102 })
  // The limits shown are themselves accepted.
  for (const unit of ['kg', 'lb']) {
    const { min, max } = bodyWeightLimits(unit)
    assert.equal(readBodyWeight(String(min), unit), min)
    assert.equal(readBodyWeight(String(max), unit), max)
  }
})

// ── Record labels ───────────────────────────────────────────────────────

const recordHistory = () =>
  rebuildRecords([
    workout('a', day(0), 'db-bench', [set(5, 100)]),
    workout('b', day(2), 'db-bench', [set(3, 135)]),
    workout('c', day(4), 'db-bench', [set(8, 125)]),
  ])
const labels = (state) => state.workouts.flatMap((w) => (w.records || []).map((r) => r.label))

test('record labels come back exactly after switching units back and forth', () => {
  const start = stateWith({ workouts: recordHistory() })
  assert.deepEqual(labels(start), ['Heaviest: 135 lb', 'Best set: est. 1RM 158 lb'])
  let state = start
  for (let i = 0; i < 5; i++) {
    state = switchUnits(state, 'kg')
    assert.deepEqual(labels(state), ['Heaviest: 61.2 kg', 'Best set: est. 1RM 72 kg'])
    state = switchUnits(state, 'lb')
    assert.deepEqual(labels(state), labels(start), `round trip ${i + 1}`)
  }
})

test('a unit switch in one tab merges with a workout edit in another, labels intact', () => {
  const base = stateWith({ workouts: recordHistory() })
  const local = switchUnits(base, 'kg')
  const remote = { ...base, workouts: base.workouts.map((w) => (w.id === 'a' ? { ...w, note: 'Felt strong' } : w)) }
  const merged = mergeBrowserEdits(base, local, remote)
  assert.equal(merged.settings.weightUnit, 'kg')
  assert.equal(merged.workouts.find((w) => w.id === 'a').note, 'Felt strong')
  assert.deepEqual(labels(merged), labels(local))
})
