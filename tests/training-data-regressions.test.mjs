import test from 'node:test'
import assert from 'node:assert/strict'
import { makeUser, at } from './helpers/engine-sim.mjs'
import { defaultState, loadState, normalizeState, saveState, STORAGE_KEY } from '../src/lib/storage.js'
import { validateBackup } from '../src/lib/backup.js'
import { buildSession, enterWork, completeSet, addSet, personalBests, MAX_ROUTINE_SETS } from '../src/lib/workout.js'
import { correctWorkout } from '../src/lib/workout-history.js'
import { weeklyRecap } from '../src/lib/week.js'
import { weekVolume } from '../src/lib/derive.js'
import { checkinSchedule } from '../src/lib/planner.js'
import { parseRequest } from '../src/lib/assistant/parse.js'
import { applyPreview, historyResult, previewChanges, progressResult, undoChange } from '../src/lib/assistant/actions.js'
import { previewReplan } from '../src/lib/engine/replan.js'
import { buildGraph, graphAt, liveRecord } from '../src/lib/strength/graph.js'
import { presetImpact, saveTrainingEvent } from '../src/lib/training-events.js'
import { sportScheduleContext } from '../src/lib/sport-schedule.js'
import { buildBaselineSession } from '../src/lib/baseline.js'
import { startingSessionPreview } from '../src/lib/onboarding-story.js'

const today = '2026-11-19'
const now = at(today, 9)
const exercise = (exId, sets) => ({ exId, name: exId, type: 'reps', weighted: true, sets })
const record = (id, date, unit, exercises, kind = 'routine') => ({ id, date, unit, exercises, kind })
const routine = (item) => ({ id: 'routine', name: 'Routine', lockedTargets: true, location: 'gym', items: [item] })

test('restore rejects missing names, duplicate IDs and dates that roll into the next month', () => {
  for (const patch of [
    { routines: [{ id: 'r', items: [] }] },
    { workouts: [record('w', '2026-11-31', 'lb', [])] },
    { workouts: [record('w', today, 'lb', []), record('w', today, 'lb', [])] },
    { checkins: [{ id: 'c', date: today, review: { observations: [{}] } }] },
  ]) assert.throws(() => validateBackup({ ...defaultState(), ...patch }), /backup/)
})

test('browser conflicts survive a refresh and explicit resolution keeps unrelated edits', async (t) => {
  const storage = new Map([[STORAGE_KEY, JSON.stringify(defaultState())]])
  const tabs = new Map()
  const mockStorage = (store) => ({
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  })
  const mocks = {
    localStorage: mockStorage(storage),
    sessionStorage: mockStorage(tabs),
    navigator: { locks: { request: async (_lock, work) => work() } },
  }
  for (const [key, value] of Object.entries(mocks)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original)
      else delete globalThis[key]
    })
  }
  const base = loadState()
  const local = { ...base, settings: { ...base.settings, name: 'Mine' } }
  const remote = { ...base, settings: { ...base.settings, name: 'Theirs', theme: 'dark' } }
  storage.set(STORAGE_KEY, JSON.stringify(remote))
  await assert.rejects(saveState(local), /Another tab changed/)
  const recovered = loadState()
  assert.equal(recovered.settings.name, 'Mine')
  await assert.rejects(saveState(recovered), /Another tab changed/)
  const merged = await saveState(recovered, { keepLocal: true })
  assert.equal(merged.settings.name, 'Mine')
  assert.equal(merged.settings.theme, 'dark')
  assert.equal(tabs.size, 0)
})

test('an oversized routine stays usable and an extra set has its own feedback', () => {
  const large = buildSession(routine({ exId: 'push-up', sets: 2 ** 32, reps: 8 }), { now })
  assert.equal(large.exercises[0].sets.length, MAX_ROUTINE_SETS)

  let session = enterWork(buildSession(routine({ exId: 'push-up', sets: 1, reps: 8 }), { now }), now)
  session = completeSet(session, now + 1000, { feel: 'easy', reserve: 8, manual: true, test: 'passed' })
  const set = addSet(session, 0).exercises[0].sets[1]
  assert.equal(set.reps, 8)
  for (const key of ['feel', 'reserve', 'doneAt', 'manual', 'test']) assert.equal(set[key], undefined)
})

test('changing machine locations clears pending loads and undo reopens a shortened workout', () => {
  const state = makeUser({ places: [{ id: 'gym2', name: 'Second gym', type: 'gym' }] })
  const machine = buildSession(routine({ exId: 'machine-chest-press', sets: 2, reps: 8, weight: 145 }), { now })
  const moved = previewReplan(state, machine, { location: 'gym2' }, { now, today }).session
  assert.equal(moved.location, 'gym2')
  assert.ok(moved.exercises[0].sets.every((set) => set.weight === null && set.targetWeight === null))

  const workout = buildSession(routine({ exId: 'push-up', sets: 2, reps: 10, restSec: 360 }), { now })
  state.activeWorkout = completeSet(enterWork(workout, now), now + 1000)
  const prompt = parseRequest('I have 5 minutes', { today })
  const preview = previewChanges(state, prompt.intents, { today, now: now + 2000 })
  const applied = applyPreview(state, preview, { today, now: now + 2000 })
  state.activeWorkout = applied.actions[0].session
  assert.equal(state.activeWorkout.phase, 'done')
  const restored = undoChange(state, applied.undo, { now: now + 3000 }).actions[0].session
  assert.equal(restored.phase, 'rest')
  assert.deepEqual(restored.exercises[0].sets.map((set) => set.status), ['done', 'todo'])
  assert.equal(restored.pausedAt, null)
})

test('live fatigue decays from the logged set time', () => {
  const workout = buildSession(routine({ exId: 'push-up', sets: 1, reps: 8 }), { now: now - 7200000 })
  const graph = buildGraph({ today, now })
  const fatigue = (at) => {
    const session = completeSet(enterWork(workout, at), at, { feel: 'hard' })
    return Math.max(...graphAt(graph, now, liveRecord(session, now)).fatigue.acute)
  }
  assert.ok(fatigue(now - 3600000) < fatigue(now) / 2)
})

test('mixed units, assistance, and recap ties preserve the meaning of logged sets', () => {
  const lb = record('lb', today, 'lb', [exercise('bench-press', [{ weight: 150, reps: 10 }])])
  const kg = record('kg', today, 'kg', [exercise('bench-press', [{ weight: 80, reps: 10 }])])
  assert.ok(Math.abs(weekVolume([lb, kg], today, 'lb').now - 3263.7) < 0.1)
  assert.ok(personalBests([lb, kg], 'lb')[0].weight > 176)
  const assisted = record('assist', today, 'lb', [
    exercise('assisted-pull-up', [{ weight: 40, reps: 7 }, { weight: 40, reps: 9 }]),
  ])
  assert.equal(personalBests([assisted], 'lb')[0].reps, 9)
  const blank = [exercise('bench-press', [{ weight: '', reps: 8 }])]
  assert.throws(() => correctWorkout(lb, { date: today, note: '', exercises: blank }, today), /valid weight/)

  const state = defaultState()
  for (const reps of [[3, 8], [8, 3]]) {
    state.workouts = [
      record('prior', '2026-11-15', 'lb', [exercise('bench-press', reps.map((reps) => ({ weight: 100, reps })))]),
      record('recent', today, 'lb', [exercise('bench-press', [{ weight: 105, reps: 4 }])]),
    ]
    assert.equal(weeklyRecap(state, today, 'current').progress, null)
  }
})

test('Ask keeps decimal durations and matches history counts and rep progress', () => {
  assert.equal(parseRequest('I have 12.5 minutes', { today }).intents[0].args.minutes, 13)
  const state = defaultState()
  state.workouts = [
    record('a', '2026-11-17', 'lb', [exercise('bench-press', [{ weight: 100, reps: 10 }])]),
    record('b', '2026-11-18', 'lb', [exercise('bench-press', [{ weight: 100, reps: 15 }])]),
    record('c', today, 'lb', [exercise('bench-press', [{ weight: 20, reps: 8 }])], 'pump'),
  ]
  assert.equal(progressResult(state, 'bench-press', today).direction, 'up')
  assert.equal(historyResult(state, { from: '2026-11-15', to: today, filter: 'training' }, today).trainingDays, 2)
})

test('restored weekly sport schedules remain active after saving a one-off event', () => {
  const state = defaultState()
  delete state.settings.training.eventMode
  state.settings.training.sportSchedule = [
    { id: 'weekly', sport: 'tennis', type: 'practice', effort: 'normal', time: '12:00', minutes: 60, repeat: 'weekly', days: [4] },
  ]
  const training = normalizeState(state).settings.training
  const updated = saveTrainingEvent(training, {
    id: 'one-off', title: 'Tennis match', kind: 'competition', sport: 'tennis', date: today, time: '18:00',
    minutes: 60, effort: 'normal', status: 'planned', impact: presetImpact('tennis', 'normal', 'competition'),
  })
  assert.deepEqual(sportScheduleContext(updated, { today, now }).upcoming.map(({ id }) => id), ['weekly', 'one-off'])
})

test('onboarding previews the actual starting-point exercises and opens the latest same-day photos', () => {
  const state = makeUser()
  const options = { today, now }
  const preview = startingSessionPreview(state, state.settings.training, options)
  assert.deepEqual(preview.moves.map(({ exId }) => exId), buildBaselineSession(state, options).exercises.map(({ exId }) => exId))
  state.checkins = [{ id: 'first', date: today, createdAt: 1 }, { id: 'second', date: today, createdAt: 2 }]
  assert.equal(checkinSchedule(state, today).latest.id, 'second')
})
