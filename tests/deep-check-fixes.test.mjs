// Fixes from the December 2026 walk-through of every screen.
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseLoads } from '../src/lib/preferences.js'
import { endingStory, whoOptions } from '../src/lib/ending.js'
import { buildSession, completeSet, pause, resume, stepOrder, toWorkoutRecord, bestLifts } from '../src/lib/workout.js'
import { shortenSession } from '../src/lib/workout-adjustments.js'
import { sessionPace } from '../src/lib/engine/pace.js'
import { rolloverCandidates } from '../src/lib/engine/rollover.js'
import { recordBook } from '../src/lib/personal-records.js'
import { makeUser, train, at } from './helpers/engine-sim.mjs'

test('a decimal comma is one weight, while commas still separate a list', () => {
  assert.deepEqual(parseLoads('12,5'), [12.5])
  assert.deepEqual(parseLoads('12,5, 15, 17,5'), [12.5, 15, 17.5])
  assert.deepEqual(parseLoads('5,10,15'), [5, 10, 15])
  assert.deepEqual(parseLoads('2,5,7'), [2, 5, 7])
  assert.deepEqual(parseLoads('5,10'), [5, 10])
  assert.deepEqual(parseLoads('22.5'), [22.5])
  assert.deepEqual(parseLoads('20, 5, 10, 5'), [5, 10, 20])
  assert.deepEqual(parseLoads('5; 7,5'), [5, 7.5])
  assert.throws(() => parseLoads('12,5,'))
})

test('the people beside them get the right verb, alone or together', () => {
  for (const exactAge of [16, 24, 40, 65]) {
    const p = {
      onboardingAgeConfirmed: true,
      ageGroup: exactAge < 18 ? '13-17' : '18+',
      exactAge,
      gender: 'Woman',
      goal: 'General fitness',
      sports: [],
    }
    for (const [who] of whoOptions(p)) {
      const line = endingStory({ ...p, story: { who: [who] } })['end-them'].say[0]
      if (!/right there with you/.test(line)) continue
      const plural = /^Your (friends|kids|grandkids) /.test(line)
      assert.match(line, plural ? / are right there/ : / is right there/, `${who}: ${line}`)
    }
  }
  const both = endingStory({
    onboardingAgeConfirmed: true,
    ageGroup: '18+',
    exactAge: 40,
    goal: 'General fitness',
    sports: [],
    story: { who: whoOptions({ ageGroup: '18+', exactAge: 40 }).map(([id]) => id).filter((id) => id !== 'me').slice(0, 2) },
  })['end-them'].say[0]
  assert.match(both, / are right there with you\.$/)
})

test('logged set pace excludes an eight-minute pause between sets', () => {
  const start = at('2026-12-01')
  const routine = { name: 'Workout', items: [{ exId: 'bodyweight-squat', sets: 2, reps: 10, restSec: 45 }] }
  const first = completeSet(buildSession(routine, { now: start }), start + 30_000)
  const ordinary = toWorkoutRecord(completeSet(first, start + 110_000), [], { now: start + 110_000 })
  const paused = resume(pause(first, start + 40_000), start + 520_000)
  const delayed = toWorkoutRecord(completeSet(paused, start + 590_000), [], { now: start + 590_000 })
  assert.equal(sessionPace(ordinary).actual, 80)
  assert.deepEqual(sessionPace(delayed), sessionPace(ordinary))
})

test('a shortened circuit keeps its round order within the time limit', () => {
  const moves = ['bodyweight-squat', 'push-up', 'glute-bridge']
  const circuit = buildSession({
    name: 'Circuit', circuit: true,
    items: moves.map((exId) => ({ exId, sets: 4, reps: 10, restSec: 45 })),
  })
  const shortened = shortenSession(circuit, 6)
  const pending = stepOrder(shortened).filter(({ ex, set }) => shortened.exercises[ex].sets[set].status === 'todo')
  assert.deepEqual(pending.slice(0, 3).map(({ ex }) => shortened.exercises[ex].exId), moves)
})

test('recovery sessions do not satisfy an unfinished strength dose', () => {
  const day = '2026-12-01'
  const recoveryDay = '2026-12-02'
  const first = train(makeUser(), {
    name: 'Strength', kind: 'adaptive', location: 'gym',
    items: [{ exId: 'push-up', sets: 1, reps: 10, restSec: 60 }, { exId: 'leg-extension', sets: 3, reps: 10, restSec: 60 }],
  }, day, { sets: (e) => e.exId === 'leg-extension' ? 0 : Infinity, finishReason: 'time' })
  const recovery = train(first.state, {
    name: 'Gentle movement', kind: 'recovery',
    items: ['quiet-march', 'hip-flexor', 'hamstring-stretch'].map((exId) => ({ exId, sets: 1, sec: 45 })),
  }, recoveryDay)
  const rolls = rolloverCandidates(recovery.state.workouts, { today: recoveryDay, now: at(recoveryDay, 18) })
  assert.equal(rolls.active.find((c) => c.exId === 'leg-extension')?.remainingSets, 3)
})

test('personal bests distinguish missing assistance from a deliberate zero', () => {
  const exId = 'assisted-pull-up'
  const date = '2026-12-01'
  const logs = [{ id: 'record', date, unit: 'lb', exercises: [{ exId, sets: [{ reps: 5, weight: null }, { reps: 8, weight: 35 }] }] }]
  assert.equal(bestLifts(logs, exId, 'lb').assistance, 35)
  assert.equal(recordBook(logs, [], 'lb', date)[0].best.weight, 35)
  logs[0].exercises[0].sets.push({ reps: 1, weight: 0 })
  assert.equal(recordBook(logs, [], 'lb', date)[0].best.weight, 0)
})
