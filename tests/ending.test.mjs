// The ending before the paywall: every combination of answers gets a complete
// story, and under-18s only ever see the dream: nothing about weight, guilt or being looked at.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  AGE_BANDS,
  LONG_OPTIONS,
  TARGET_OPTIONS,
  ageChoices,
  avoidOptions,
  bandOf,
  bigDay,
  endingSteps,
  endingStory,
  eventOptions,
  payTimeline,
  reasonOptions,
  targetPhrase,
  targetQuestion,
  toggleAvoid,
  whoOptions,
} from '../src/lib/ending.js'
import { onboardingSteps } from '../src/lib/onboarding.js'

const today = '2026-12-03'
const GOALS = ['Build muscle', 'Get stronger', 'Lose weight', 'General fitness']
const adult = (exactAge, more = {}) => ({
  onboardingAgeConfirmed: true,
  ageGroup: '18+',
  exactAge,
  gender: 'Man',
  goal: 'Build muscle',
  sports: [],
  ...more,
})
const teen = (more = {}) => ({
  onboardingAgeConfirmed: true,
  ageGroup: '13-17',
  gender: 'Woman',
  goal: 'Get stronger',
  sports: [],
  ...more,
})
const days = (p) => [
  ...TARGET_OPTIONS.filter(([id]) => id !== 'event').map(([id]) => ({ targetBy: id })),
  ...eventOptions(p).map(([id]) => ({ targetBy: 'event', targetEvent: id })),
]
const words = (story) => JSON.stringify(story)

test('every adult, goal, day, person and answer has a whole story', () => {
  for (const age of [18, 30, 45, 60])
    for (const gender of ['Woman', 'Man', 'Non-binary'])
      for (const goal of GOALS) {
        const p = adult(age, { gender, goal })
        assert.equal(avoidOptions(p).length, 4)
        assert.equal(reasonOptions(p).length, 4)
        for (const day of days(p))
          for (const [who] of whoOptions(p))
            for (const hide of [[0], [1], [2], [3], [0, 1, 2]])
              for (const [long] of LONG_OPTIONS) {
                const me = { ...p, ...day, story: { why: hide[0], who, hide, long } }
                const story = endingStory(me, today)
                for (const step of endingSteps(me)) {
                  const screen = story[step]
                  assert.ok(
                    screen && (screen.options || screen.title || screen.big || screen.count || screen.list),
                    `${step} ${words(me)}`,
                  )
                }
                assert.ok(!/undefined|null|\{\w+\}/.test(words(story)), words(me))
              }
      }
})

test('someone who just started this is never told what they missed', () => {
  const steps = endingSteps(adult(24, { story: { long: 'new' } }))
  assert.ok(steps.includes('end-fresh') && !steps.includes('end-miss') && !steps.includes('end-because'))
})

test('under 18, it is only the dream, with nothing about weight, guilt or being looked at', () => {
  const p = teen()
  assert.deepEqual(endingSteps(p), [
    'end-why',
    'end-who',
    'end-wear',
    'end-wear-dream',
    'end-day',
    'end-them',
    'end-feel',
  ])
  for (const gender of ['Woman', 'Man', 'x'])
    for (const goal of ['Build muscle', 'Get stronger', 'General fitness'])
      for (const day of days(p))
        for (const [who] of whoOptions(p))
          for (const wear of [0, 1, 2, 3]) {
            const me = teen({ gender, goal, ...day, story: { who: [who], why: [0, 1], wear } })
            const text = words([endingStory(me, today), bigDay(me, today), targetQuestion(me)])
            assert.ok(
              !/body|weight|fat|slim|skinny|ugly|mirror|cover-up|staring|stare|heads turn|lazy|worse|missed|ashamed|embarrass|notice|ex\b|crush|undefined/i.test(
                text,
              ),
              text,
            )
          }
  assert.deepEqual(endingSteps({ ageGroup: 'under-13' }), [])
  assert.ok(!onboardingSteps(p).includes('physique'))
  assert.ok(!onboardingSteps({ ...p, ageGroup: 'under-13' }).includes('target'))
})

test('the exact age stays inside the range they picked, and only adults are asked', () => {
  for (const [id, , group, from, to] of AGE_BANDS)
    if (from) {
      const ages = ageChoices({ ageBand: id })
      assert.deepEqual([group, ages[0], ages.at(-1)], ['18+', from, to])
      assert.ok(ages.every((age) => bandOf(age) === id))
    }
  assert.ok(onboardingSteps(adult(24)).includes('exact-age'))
  assert.ok(!onboardingSteps(teen()).includes('exact-age'))
})

test('the event question follows their age, and an event from another age is dropped', () => {
  const steps = (p) => onboardingSteps(p)
  assert.ok(steps(adult(24, { targetBy: 'event' })).includes('target-event'))
  assert.ok(!steps(adult(24, { targetBy: 'summer' })).includes('target-event'))
  assert.equal(
    targetPhrase(adult(24, { targetBy: 'event', targetEvent: 'spring-break' })),
    'for spring break',
  )
  assert.equal(targetPhrase(adult(66, { targetBy: 'event', targetEvent: 'spring-break' })), null)
})

test('“None of these” is never picked with anything else', () => {
  assert.deepEqual(toggleAvoid([0, 2], 3), [3])
  assert.deepEqual(toggleAvoid([3], 1), [1])
  assert.deepEqual(toggleAvoid([1, 2], 1), [2])
})

test('the paywall says when money moves', () => {
  assert.deepEqual(
    payTimeline('year', today).map(([, what]) => what),
    ['You pay $0', 'We remind you it’s ending', '$59.99, unless you cancel'],
  )
  // A month after January 31 is the end of February, not March.
  assert.match(payTimeline('month', '2027-01-31')[1][0], /28/)
})
