// The first-run (Ink) setup: four chapters that each end on a page saying the
// answers back, progress that only moves forward, words instead of numbers,
// and drafts from the older flow resuming at a screen that still exists.
import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultState } from '../src/lib/storage.js'
import { SPORTS } from '../src/lib/sports.js'
import { onboardingSteps, PAYWALL_STEPS } from '../src/lib/onboarding.js'
import {
  firstRunStep,
  inkProgress,
  pageRows,
  planSummary,
  weekDays,
  weekLine,
  writingLines,
} from '../src/lib/onboarding-ink.js'

const base = defaultState().settings.training
const profiles = [
  base,
  { ...base, location: 'home', hasHomeSetup: true, equipment: ['Dumbbells'], sports: ['tennis'], wantsSport: true, avoidMuscles: ['Shoulders'], baselineMode: 'manual' },
  { ...base, location: 'on-the-go', baselineMode: 'none' },
]

test('four chapters in order, with no recap pages between them', () => {
  for (const p of profiles) {
    const steps = onboardingSteps(p)
    const starts = ['reason', 'rhythm', 'comfort', 'building-demo', 'signed']
    const at = starts.map((s) => steps.indexOf(s))
    assert.ok(at.every((i, k) => i > -1 && (!k || i > at[k - 1])), String(at))
    assert.ok(!steps.some((s) => s.startsWith('page-')))
    assert.ok(!steps.includes('experience-moment') && !steps.includes('learns-moment'))
    assert.equal(new Set(steps).size, steps.length)
  }
})

test('the tally only moves forward and finishes all four chapters', () => {
  for (const p of profiles)
    for (const options of [undefined, { previewPaywall: true }]) {
      const steps = onboardingSteps(p, options)
      let last = 0
      for (const step of steps) {
        const { chapter, marks } = inkProgress(step, steps)
        assert.ok(marks >= 0 && marks <= 4, step)
        const value = chapter * 10 + marks
        assert.ok(value >= last, `${step}: ${value} after ${last}`)
        last = value
      }
      assert.equal(inkProgress('signed', steps).chapter, 4)
      assert.equal(inkProgress('ready-demo', steps).chapter, 5)
      assert.equal(inkProgress('rhythm', steps).chapter, 2)
      assert.equal(inkProgress('rhythm', steps).marks, 0)
    }
})

test('pages say the answers back in words, never numbers, and each answer opens its question', () => {
  const p = {
    ...base,
    goal: 'Get stronger',
    experience: 'Starting out',
    onboardingReason: 'time',
    minutes: 30,
    location: 'gym',
    hasHomeSetup: true,
    trainingTime: 'evening',
    avoidMuscles: ['Shoulders'],
    sports: ['tennis'],
    variety: 'balanced',
  }
  const target = { goalMode: 'target', weeklyGoal: 3 }
  const answers = (page, profile = p, options = target) => pageRows(page, profile, options).map((row) => row.answer)
  assert.deepEqual(answers('page-one'), ['Get stronger', 'A fresh start', 'The short days'])
  assert.deepEqual(answers('page-two'), ['Three evenings a week', 'Half an hour', 'At the gym and at home'])
  assert.deepEqual(answers('page-three'), ['Shoulders', 'Tennis', 'Interesting'])
  const steps = onboardingSteps(p)
  for (const page of ['page-one', 'page-two', 'page-three'])
    for (const { step, lead, answer } of pageRows(page, p, target)) {
      assert.ok(steps.indexOf(step) > -1 && steps.indexOf(step) < steps.indexOf('building-demo'), step)
      assert.ok(!/\d/.test(lead + answer), answer)
    }
  for (const line of writingLines(p, target)) assert.ok(!/\d/.test(line), line)
  // Without a weekly target, or optional answers, every row still has one.
  assert.equal(answers('page-two', p, { goalMode: 'flexible', weeklyGoal: 3 })[0], 'Whenever you’re free')
  assert.deepEqual(answers('page-three', base), ['Nothing for now', 'Everyday life', 'Interesting'])
})

test('a sport with two names reads like one', () => {
  const line = (id) => writingLines({ ...base, sports: [id] }, { goalMode: 'flexible' }).at(-1)
  const id = (name) => SPORTS.find((s) => s.name.startsWith(name)).id
  assert.equal(line(id('Soccer')), 'Fresh for soccer')
  assert.equal(line(id('Rugby')), 'Fresh for rugby or American football')
})

test('the week, the plan card and the signed line follow the answers', () => {
  for (let n = 1; n <= 7; n++) assert.equal(weekDays(n).filter(Boolean).length, n)
  assert.equal(weekDays(0).filter(Boolean).length, 0)
  assert.equal(weekLine({ trainingTime: 'evening' }, { goalMode: 'target', weeklyGoal: 3 }), 'Three evenings. That’s it.')
  assert.equal(weekLine({}, { goalMode: 'flexible', weeklyGoal: 3 }), 'Whenever you’re free. That’s it.')
  assert.equal(
    planSummary({ goal: 'Get stronger', trainingTime: 'evening', avoidMuscles: ['Shoulders'] }, { goalMode: 'target', weeklyGoal: 3 }),
    'Stronger, three evenings a week, easy on the shoulders.',
  )
})

test('drafts saved on a retired screen resume on one that exists', () => {
  const steps = onboardingSteps(base, { previewPaywall: true })
  for (const old of [
    'reason-demo', 'solution-demo', 'goal-demo', 'year-demo', 'equipment-demo', 'recent-demo', 'photo-demo', 'review',
    'feel-demo', 'midworkout-demo', 'path-demo', 'paywall', 'value-demo', 'barrier-time-demo',
    'trial-one', 'trial-name', 'paywall-reminder', 'chapter-two', 'chapter-three', 'chapter-four',
    'page-one', 'page-two', 'page-three', 'experience-moment', 'learns-moment',
  ])
    assert.ok(steps.includes(firstRunStep(old)), `${old} → ${firstRunStep(old)}`)
  assert.equal(firstRunStep('goal'), 'goal')
  // Development builds only: the paywall preview has no screens in a release.
  assert.ok(!onboardingSteps(base).some((s) => PAYWALL_STEPS.includes(s)))
})
