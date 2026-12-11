// Fixes from the second December 2026 pass: every typed decimal accepts a
// comma, the assistant reads "45mins" and refuses dates that don't exist, Undo
// follows its set when exercises are removed or swapped, and going back to a
// set after finishing an exercise restarts the workout clock.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readDecimal } from '../src/lib/decimal.js'
import { readManualBaseline } from '../src/lib/starting-profile.js'
import { correctWorkout } from '../src/lib/workout-history.js'
import { parseMinutes, parseRange, parseRequest, normalizeText } from '../src/lib/assistant/parse.js'
import { addSet, buildSession, completeSet, jumpTo, removeExercise, undoLastSet } from '../src/lib/workout.js'
import { replaceCurrentExercise, replacementOptions } from '../src/lib/workout-adjustments.js'

const T0 = new Date('2026-12-10T17:00:00').getTime()
const MIN = 60000

// ── Decimal commas ──────────────────────────────────────────────────────

test('typed decimals accept a comma or a point, and nothing looser', () => {
  assert.equal(readDecimal('62,5'), 62.5)
  assert.equal(readDecimal('62.5'), 62.5)
  assert.equal(readDecimal(' 70 '), 70)
  assert.equal(readDecimal(62.5), 62.5)
  for (const bad of ['', '6,2,5', '62,', ',5', 'abc', '-5', '1e3', null, undefined]) assert.ok(Number.isNaN(readDecimal(bad)), String(bad))
})

test('setup height and weight accept a decimal comma', () => {
  const metric = readManualBaseline({ heightUnit: 'cm', height: '178,5', weightUnit: 'kg', weight: '70,5' })
  assert.deepEqual(metric.errors, {})
  assert.equal(metric.value.heightCm, 178.5)
  assert.equal(metric.value.weightKg, 70.5)
  const imperial = readManualBaseline({ heightUnit: 'ft', feet: '5', inches: '10,5', weightUnit: 'lb', weight: '155,5' })
  assert.deepEqual(imperial.errors, {})
  assert.ok(Math.abs(imperial.value.heightCm - (5 * 12 + 10.5) * 2.54) < 1e-9)
  // Feet are whole; typed junk is still an error.
  assert.ok(readManualBaseline({ heightUnit: 'ft', feet: '5,5', inches: '0', weightUnit: 'kg', weight: '70' }).errors.height)
  assert.ok(readManualBaseline({ heightUnit: 'cm', height: '178', weightUnit: 'kg', weight: '70,,5' }).errors.weight)
})

test('editing a past workout keeps a comma weight instead of rejecting it', () => {
  const workout = {
    id: 'w1',
    date: '2026-12-08',
    unit: 'lb',
    kind: 'manual',
    exercises: [{ exId: 'bench-press', name: 'Bench press', type: 'reps', weighted: true, sets: [{ kind: 'work', status: 'done', reps: 10, weight: 60 }] }],
  }
  const edited = correctWorkout(
    workout,
    { date: '2026-12-08', note: '', exercises: [{ ...workout.exercises[0], sets: [{ ...workout.exercises[0].sets[0], weight: '62,5' }] }] },
    '2026-12-10',
  )
  assert.equal(edited.exercises[0].sets[0].weight, 62.5)
})

// ── Assistant ───────────────────────────────────────────────────────────

test('"45mins" and "1.5hrs" are read as times', () => {
  const minutes = (text) => parseRequest(text, { today: '2026-12-10', places: [] }).intents.find((i) => i.type === 'plan.minutes')?.args.minutes
  assert.equal(minutes('make it 45mins'), 45)
  assert.equal(minutes('give me 20min'), 20)
  assert.equal(minutes('1.5hrs'), 90)
  assert.equal(minutes('just 2hours'), 120)
  assert.equal(normalizeText('45mins'), '45 mins')
  assert.equal(normalizeText('admin minutes'), 'admin minutes', 'words that merely end in "min" are left alone')
  assert.equal(parseMinutes(' 45 minutes '), 45)
})

test('a date that does not exist is asked about, not moved to another day', () => {
  const today = '2026-12-10'
  assert.equal(parseRange(' since february 30 ', today).invalid, true)
  assert.equal(parseRange(' since 2026-02-30 ', today).invalid, true)
  assert.equal(parseRange(' since february 29 ', today).invalid, true, '2026 is not a leap year')
  assert.equal(parseRange(' since february 29 ', '2028-03-10').from, '2028-02-29')
  // Real dates still work, and a date later this year means last year's.
  assert.equal(parseRange(' since december 20 ', today).from, '2025-12-20')
  assert.equal(parseRange(' since march 3 ', today).from, '2026-03-03')
  assert.deepEqual(parseRange(' in february ', today), { from: '2026-02-01', to: '2026-02-28', label: 'in february' })
  const parsed = parseRequest('show workouts since February 30', { today, places: [] })
  assert.equal(parsed.intents.length, 0)
  assert.match(parsed.clarify.question, /February 30 isn’t a date/)
  assert.deepEqual(parsed.clarify.options.map((o) => o.args.label), ['past 7 days', 'past 30 days', 'past 90 days'])
  assert.ok(parsed.clarify.options.every((o) => o.type === 'history.show' && o.args.to === today))
})

// ── Undo and the workout clock ──────────────────────────────────────────

// Work sets only: the planner may put a warm-up first.
const work = (s, ex) => s.exercises[ex].sets.map((x, j) => (x.kind === 'warmup' ? -1 : j)).filter((j) => j >= 0)
const session = (items, kind = 'adaptive') => {
  const s = buildSession({ id: 'r', lockedTargets: true, items }, { now: T0 })
  return { ...s, kind, phase: 'work', startedAt: T0, pausedAt: null, pausedMs: 0, cursor: { ex: 0, set: 0 } }
}
const item = (exId, weight) => ({ exId, sets: 2, reps: 10, weight, restSec: 0 })

test('removing an exercise keeps Undo on the set it was about', () => {
  const start = session([item('goblet-squat', 30), item('bench-press', 60), item('leg-press', 90)])
  const original = start.exercises[1]
  const [first, second] = work(start, 1)
  // Log the bench press at a new weight, which also changes its next set.
  const logged = completeSet({ ...start, cursor: { ex: 1, set: first } }, T0 + MIN, { weight: 65 })
  assert.equal(logged.exercises[1].sets[second].weight, 65)

  const removed = removeExercise(logged, 0)
  assert.deepEqual(removed.lastLogged, { ex: 0, set: first })
  const undone = undoLastSet(removed, T0 + 2 * MIN)
  assert.deepEqual(undone.exercises[0], original, 'the bench press is back exactly as planned')
  assert.equal(undone.exercises[1].exId, 'leg-press')

  // Removing the exercise that holds the logged set leaves nothing to undo.
  const gone = removeExercise(logged, 1)
  assert.equal(gone.lastLogged, null)
  assert.equal(gone.beforeLog, null)
  assert.equal(undoLastSet(gone, T0 + 2 * MIN), gone)
})

test('swapping an earlier exercise keeps Undo on the set logged after it', () => {
  const state = { settings: { weightUnit: 'lb', training: {} }, metrics: {}, routines: [], workouts: [], customExercises: [], activeWorkout: null }
  const start = session([item('goblet-squat', 30), item('bench-press', 60), item('leg-press', 90)])
  const [benchFirst, benchSecond] = work(start, 1)
  const [legFirst] = work(start, 2)
  // One bench set, then a leg press set, then back to the bench press to swap it.
  let s = completeSet({ ...start, cursor: { ex: 1, set: benchFirst } }, T0 + MIN)
  s = completeSet({ ...s, phase: 'work', cursor: { ex: 2, set: legFirst } }, T0 + 2 * MIN)
  const working = { ...s, phase: 'work', cursor: { ex: 1, set: benchSecond } }
  const option = replacementOptions(state, working, { now: T0 + 3 * MIN, today: '2026-12-10' })[0]
  assert.ok(option, 'there is something to swap to')
  const swapped = replaceCurrentExercise(working, option, state, T0 + 3 * MIN)
  assert.deepEqual(swapped.exercises.map((e) => e.exId), ['goblet-squat', 'bench-press', option.id, 'leg-press'], 'the done bench set stays as its own exercise')
  assert.deepEqual(swapped.lastLogged, { ex: 3, set: legFirst })
  const undone = undoLastSet(swapped, T0 + 4 * MIN)
  assert.equal(undone.exercises[3].sets[legFirst].status, 'todo', 'Undo took back the leg press set')
  assert.equal(undone.exercises[1].sets.filter((x) => x.status === 'done').length, 1, 'the bench set is untouched')
})

test('going back to a set after finishing an exercise restarts the clock', () => {
  let s = session([item('bench-press', 60)], 'manual')
  s.exercises[0].sets.forEach((_, j) => {
    s = completeSet({ ...s, phase: 'work', cursor: { ex: 0, set: j } }, T0 + (j + 1) * MIN)
  })
  const done = T0 + s.exercises[0].sets.length * MIN
  assert.equal(s.phase, 'between')
  assert.equal(s.pausedAt, done)

  s = addSet(s, 0)
  const back = jumpTo(s, { ex: 0, set: s.exercises[0].sets.length - 1 }, done + 3 * MIN)
  assert.equal(back.phase, 'work')
  assert.equal(back.pausedAt, null, 'the clock runs again')
  assert.equal(back.pausedMs, 3 * MIN, 'the time spent between exercises is not counted as training')
})
