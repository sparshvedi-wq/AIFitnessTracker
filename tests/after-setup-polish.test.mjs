// What happens after the paywall: the starting-weights session, the first
// real plan, and the edits people make once they are set up.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { at, makeUser, recommend } from './helpers/engine-sim.mjs'
import { lifter, runBaseline } from './helpers/baseline-sim.mjs'
import * as B from '../src/lib/baseline.js'
import { startingWeights } from '../src/lib/strength/index.js'
import { profileOf } from '../src/lib/planner.js'
import { defaultState } from '../src/lib/storage.js'
import { initialBaselineMetric } from '../src/lib/starting-profile.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('after "Too heavy" only lighter weights are offered', () => {
  const guess = { suggested: 65, choices: [45, 55, 65, 75] }
  assert.deepEqual(B.choicesAfterTooHeavy(guess, undefined), { choices: [45, 55, 65, 75], suggested: 65 })
  assert.deepEqual(B.choicesAfterTooHeavy(guess, 65), { choices: [45, 55], suggested: 55 })
  // On an assisted machine "too heavy" means more help.
  assert.deepEqual(B.choicesAfterTooHeavy({ suggested: 40, choices: [30, 40, 50, 60] }, 40, true), {
    choices: [50, 60],
    suggested: 50,
  })
  assert.deepEqual(B.choicesAfterTooHeavy(null, 45), { choices: [], suggested: null })
})

test('an empty bar that is too heavy offers no heavier bar, and the move can be swapped', () => {
  const date = '2026-09-01'
  const state = makeUser({
    gender: 'Woman',
    ageGroup: '18+',
    onboardingAgeConfirmed: true,
    experience: 'Some experience',
    location: 'gym',
    goal: 'Build muscle',
    minutes: 45,
  })
  const p = profileOf(state)
  const now = at(date, 10)
  let s = B.beginBaseline(B.buildBaselineSession(state, { today: date, now }), now)
  s = B.skipBaselineMove(s, now + 1000)
  const ex = s.exercises[s.cursor.ex]
  assert.equal(ex.exId, 'back-squat')
  const args = {
    workouts: [],
    learning: null,
    metrics: {},
    unit: 'lb',
    today: date,
    now,
    goal: p.goal,
    experience: p.experience,
    customExercises: [],
    place: s.location,
    sizes: [],
    exId: ex.exId,
    scale: B.firstGuessScale(p, ex.exId),
  }
  s = B.baselineTooHeavy(B.pickBaselineWeight(s, 45), now + 2000)
  const after = B.choicesAfterTooHeavy(startingWeights(args, s), s.baseline.tooHeavy)
  assert.deepEqual(after.choices, [])
  assert.equal(after.suggested, null)
  assert.ok(s.exercises[s.cursor.ex].alternatives.length > 0)
  const swapped = B.swapBaselineMove(s)
  assert.notEqual(swapped.exercises[swapped.cursor.ex].exId, 'back-squat')
})

test('a borrowed first guess for lunges is a real set that stops short of failure', () => {
  const who = lifter({ general: -0.2, bw: 170 })
  const state = makeUser({
    gender: 'Man',
    ageGroup: '18+',
    onboardingAgeConfirmed: true,
    experience: 'Starting out',
    location: 'gym',
    goal: 'General fitness',
    minutes: 45,
  })
  const after = runBaseline(state, who, '2026-09-01').state
  const lunge = recommend(after, { date: '2026-09-03' }).items.find((i) => i.exId === 'reverse-lunge')
  assert.ok(lunge, 'the plan balances the legs with lunges')
  // Not 3 a side (the bottom of a compound range), and not past what they can do.
  assert.ok(lunge.reps >= 4 && lunge.reps <= 6, `reps ${lunge.reps}`)
  assert.ok(who.capacity('reverse-lunge', 0) - lunge.reps >= 1)
})

test('a new weight typed in "Height and weight" is logged; saving other answers is not', () => {
  const today = '2026-10-29'
  const state = defaultState()
  const first = { ...state.settings.training, baselineMode: 'manual', manualBaseline: { weightKg: 80, heightCm: 180 } }
  state.settings.training = first
  assert.equal(initialBaselineMetric(state, { ...first, minutes: 45 }, today), null)
  const changed = { ...first, manualBaseline: { weightKg: 77, heightCm: 180 } }
  const metric = initialBaselineMetric(state, changed, today)
  assert.ok(metric)
  assert.equal(metric.sampleWeight, false)
  assert.ok(Math.abs(metric.weight - 77 / 0.45359237) < 0.5)
})

test('editing answers after setup starts from the saved plan and asks before dropping changes', () => {
  const source = read('src/components/training/TrainingProfile.jsx')
  // A draft left by an earlier edit can hold answers changed since.
  assert.match(source, /const draft = returning \? null : state\.settings\.training\.onboardingDraft/)
  assert.match(source, /if \(returning \|\| committing\.current\) return/)
  assert.match(source, /title="Leave without saving\?"/)
  // The full list of answers is no longer a second page called "Your plan".
  assert.match(source, /returning && step === 'review'\s*\? 'All your answers'/)
})

test('the Training sheet uses the same rounded rows as the rest of You', () => {
  const source = read('src/components/training/PersonalSettings.jsx')
  assert.doesNotMatch(source, /icon-tile/)
  assert.match(source, /className="dash-fold"/)
  assert.match(source, /All your answers/)
  const css = read('src/index.css')
  // One switch style everywhere: the filled pill.
  assert.doesNotMatch(css, /\.segment-active \{[^}]*inset 0 0 0 2px/)
})
