// The first-run (Ink) setup: four chapters that each end on a page saying the
// answers back, progress that only moves forward, words instead of numbers,
// and drafts from the older flow resuming at a screen that still exists.
import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultState } from '../src/lib/storage.js'
import { onboardingSteps, PAYWALL_STEPS } from '../src/lib/onboarding.js'
import {
  firstRunStep,
  inkProgress,
  pageOneParts,
  pageThreeParts,
  pageTwoParts,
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
const text = (parts) => parts.map((part) => (typeof part === 'string' ? part : part.answer)).join('')

test('four chapters, each closed by a page, in order', () => {
  for (const p of profiles) {
    const steps = onboardingSteps(p)
    const pages = ['page-one', 'chapter-two', 'page-two', 'chapter-three', 'page-three', 'chapter-four', 'signed']
    const at = pages.map((s) => steps.indexOf(s))
    assert.ok(at.every((i, k) => i > -1 && (!k || i > at[k - 1])), String(at))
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
      assert.equal(inkProgress('chapter-two', steps).chapter, 2)
      assert.equal(inkProgress('chapter-two', steps).marks, 0)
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
  const one = pageOneParts(p)
  const two = pageTwoParts(p, { goalMode: 'target', weeklyGoal: 3 })
  const three = pageThreeParts(p)
  assert.equal(text(one), 'You want to get stronger. You’re just starting out, and time is what usually gets in the way.')
  assert.equal(text(two), 'You’ll train three days a week, for half an hour, at the gym and at home, mostly in the evening.')
  assert.equal(text(three), 'We’ll go easy on your shoulders, keep you fresh for tennis, and add a new move now and then.')
  const steps = onboardingSteps(p)
  for (const parts of [one, two, three])
    for (const part of parts) {
      if (typeof part === 'string') continue
      assert.ok(steps.includes(part.step), part.step)
      assert.ok(steps.indexOf(part.step) < steps.indexOf('chapter-four'), part.step)
    }
  for (const line of [text(one), text(two), text(three), ...writingLines(p, { goalMode: 'target', weeklyGoal: 3 })])
    assert.ok(!/\d/.test(line), line)
  // Without a weekly target, or optional answers, the sentences still read.
  assert.equal(text(pageTwoParts({ ...p, trainingTime: undefined }, { goalMode: 'flexible', weeklyGoal: 3 })), 'You’ll train whenever you’re free, for half an hour, at the gym and at home.')
  assert.equal(text(pageThreeParts({ ...base, variety: 'familiar' })), 'We’ll keep the moves familiar.')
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
  ])
    assert.ok(steps.includes(firstRunStep(old)), `${old} → ${firstRunStep(old)}`)
  assert.equal(firstRunStep('goal'), 'goal')
  // Development builds only: the paywall preview has no screens in a release.
  assert.ok(!onboardingSteps(base).some((s) => PAYWALL_STEPS.includes(s)))
})
