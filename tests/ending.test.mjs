// The ending before the paywall: every combination of answers gets a complete
// story, and under-18s only ever see the dream: nothing about weight, guilt or being looked at.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  imagineStyle,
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
  sportMoment,
  wearOptions,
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
                const story = endingStory(me, { name: 'River', goalMode: 'target', weeklyGoal: 2 })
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

test('an adult’s real starting point replaces invented setbacks and deadlines', () => {
  const p = adult(24, { targetBy: 'birthday', onboardingReason: 'time', story: { long: 'new', hide: [3] } })
  const story = endingStory(p, { goalMode: 'target', weeklyGoal: 2 })
  assert.ok(endingSteps(p).includes('end-heard'))
  assert.doesNotMatch(JSON.stringify(story), /missed|lazy|next week|three times|putting it off/i)
  assert.match(story['end-heard'].big, /day one/)
  assert.doesNotMatch(story['end-feel'].say.join(' '), /\d+ sessions/)
  assert.match(story['end-day'].say[0], /birthday/)
})

test('under 18, it is only the dream, with nothing about weight, guilt or being looked at', () => {
  const p = teen()
  assert.deepEqual(endingSteps(p), [
    'end-why',
    'end-who',
    'end-wear',
    'end-wear-dream',
    'end-them',
    'end-feel',
  ])
  for (const gender of ['Woman', 'Man', 'x'])
    for (const goal of ['Build muscle', 'Get stronger', 'General fitness'])
      for (const day of days(p))
        for (const [who] of whoOptions(p))
          for (const [wear] of wearOptions(p)) {
            const me = teen({ gender, goal, ...day, story: { who: [who], why: [0, 1], wear: [wear] } })
            const text = words([endingStory(me), bigDay(me), targetQuestion(me)])
            assert.ok(
              !/\bbody|weight|fat|slim|skinny|ugly|mirror|cover-up|staring|stare|heads turn|lazy|worse|missed|ashamed|embarrass|notice|ex\b|crush|undefined/i.test(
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

test('the sport moment uses the selected goal, time, place and priority', () => {
  const p = teen({
    goal: 'General fitness', sports: ['soccer'], minutes: 15, location: 'home',
    sportPriority: 'balanced',
  })
  const screen = sportMoment(p)
  assert.match(screen.lead, /fitter/)
  assert.match(screen.line, /short sessions at home.*soccer/i)

  assert.notEqual(sportMoment({ ...p, sportPriority: 'sport' }).line, screen.line)
  assert.notEqual(sportMoment({ ...p, goal: 'Get stronger' }).lead, screen.lead)
})

test('the paywall says when money moves', () => {
  assert.deepEqual(
    payTimeline('year', today).map(([, what]) => what),
    ['You pay $0', 'Two days left in your free week', '$59.99 a year, unless you cancel'],
  )
  // A month after January 31 is the end of February, not March.
  assert.match(payTimeline('month', '2027-01-31')[1][0], /28/)
})

test('the paywall line never repeats the screen before it, and a chosen day beats the sport', () => {
  for (const goal of ['Build muscle', 'Get stronger', 'Lose weight', 'General fitness'])
    for (const why of [0, 1, 2, 3]) {
      const story = endingStory(adult(30, { goal, story: { why: [why] } }))
      assert.notEqual(story.pay.line, story['end-feel'].big)
    }
  const wedding = endingStory(adult(35, { targetBy: 'event', targetEvent: 'my-wedding', sports: ['tennis'], sportPriority: 'balanced' }))
  assert.doesNotMatch(wedding['end-day'].say.join(' '), /tennis/)
  const plain = endingStory(adult(35, { targetBy: 'summer', sports: ['tennis'], sportPriority: 'balanced' }))
  assert.match(plain['end-day'].say.join(' '), /tennis/)
})

test('the imagine scenes follow age: what you wear under 30, the day from 45, both in between', () => {
  const steps = (p) => endingSteps(p).filter((s) => ['end-wear', 'end-wear-fear', 'end-wear-dream', 'end-day'].includes(s))
  assert.deepEqual(steps(teen()), ['end-wear', 'end-wear-dream'])
  assert.deepEqual(steps(adult(24)), ['end-wear', 'end-wear-fear', 'end-wear-dream'])
  assert.deepEqual(steps(adult(38)), ['end-wear', 'end-wear-fear', 'end-wear-dream', 'end-day'])
  for (const age of [50, 66]) assert.deepEqual(steps(adult(age)), ['end-day'])
  assert.equal(imagineStyle(adult(66)), 'day')
  assert.equal(endingStory(adult(66))['end-day'].say[0], 'The day comes.')
})

test('the first outfit they picked sets the scene, and only adults see the moment it goes wrong', () => {
  const woman = endingStory(adult(24, { gender: 'Woman', story: { wear: ['crop', 'leggings'] } }))
  assert.match(woman['end-wear-fear'].say[0], /crop top/)
  assert.match(woman['end-wear-dream'].say[0], /crop top/)
  assert.doesNotMatch(woman['end-wear-dream'].say.join(' '), /leggings/)
  assert.equal(woman['end-wear-dream'].big, 'You look the way you’ve always wanted to.')
  const man = endingStory(adult(35, { gender: 'Man', story: { wear: ['shirtless'] } }))
  assert.match(man['end-wear-dream'].say[0], /shirt coming off/)
  const girl = teen({ gender: 'Woman', story: { wear: ['swim'] } })
  assert.ok(!endingSteps(girl).includes('end-wear-fear'))
  assert.match(endingStory(girl)['end-wear-dream'].say[0], /swimsuit/i)
  assert.equal(endingStory(girl)['end-wear-dream'].say.length, 1)
  for (const [wear] of wearOptions(adult(30, { gender: 'Man' }))) {
    const story = endingStory(adult(30, { gender: 'Man', story: { wear: [wear] } }))
    assert.ok(story['end-wear-fear'].say[0] && story['end-wear-dream'].say[0], wear)
  }
})

test('“Whatever feels comfortable” is no longer offered, but an old pick still works', () => {
  for (const gender of ['Woman', 'Man', 'Non-binary'])
    assert.ok(!wearOptions(adult(24, { gender })).some(([id]) => id === 'comfort'))
  const old = endingStory(adult(24, { story: { wear: ['comfort'] } }))
  assert.match(old['end-wear-dream'].say[0], /anything at all/)
})

test('locked capsule photos get their own imagine scene, adults only', () => {
  const photoCapsule = { photos: ['front'], opensOn: '2027-03-07' }
  const withPhotos = adult(30, { photoCapsule })
  assert.ok(endingSteps(withPhotos).includes('end-capsule'))
  assert.match(endingStory(withPhotos)['end-capsule'].say[0], /March/)
  assert.ok(!endingSteps(adult(30)).includes('end-capsule'))
  assert.ok(!endingSteps(teen({ photoCapsule })).includes('end-capsule'))
})

test('the paywall leads with the result: their outfit, the mirror, or their sport when it comes first', () => {
  const pay = (p) => endingStory(p).pay
  // Young women see what they picked to wear; from 25 it's the mirror.
  assert.equal(pay(adult(22, { gender: 'Woman', story: { wear: ['crop'] } })).card, 'That crop top')
  assert.match(pay(adult(27, { gender: 'Woman', story: { wear: ['crop'] } })).card, /mirror/)
  assert.match(pay(adult(37, { gender: 'Woman', story: { wear: ['everyday'] } })).card, /mirror/)
  // Men see being noticed, and the headline names their goal.
  assert.equal(pay(adult(24)).title, 'Build the muscle you came for.')
  assert.equal(pay(adult(24, { goal: 'Get stronger' })).title, 'Build the strength you came for.')
  assert.match(pay(adult(24)).card, /notices/)
  // Under-18s: what they'd wear and how they feel, never their body.
  const girl = pay(teen({ story: { wear: ['leggings'] } }))
  assert.equal(girl.card, 'That pair of leggings')
  assert.equal(girl.title, 'Feel amazing in them.')
  assert.equal(pay(teen({ story: { wear: ['swim'] } })).card, 'That swimsuit')
  assert.equal(pay(teen({ gender: 'Man' })).title, 'And you feel unstoppable.')
  for (const p of [teen(), teen({ gender: 'Man' }), teen({ gender: 'Non-binary' })])
    assert.doesNotMatch(Object.values(pay(p)).join(' '), /\blook\b|muscle|\bbody|mirror|notices/i)
  // A sport leads only when it comes first, and each sport's outing has its own name.
  assert.equal(pay(adult(24, { sports: ['soccer'], sportPriority: 'sport' })).card, 'Imagine your next soccer game.')
  assert.equal(pay(adult(24, { sports: ['running'], sportPriority: 'sport' })).card, 'Imagine your next race.')
  assert.equal(pay(adult(24, { sports: ['rugby'], sportPriority: 'sport' })).card, 'Imagine your next rugby game.')
  for (const sportPriority of ['balanced', 'goal'])
    assert.match(pay(adult(24, { sports: ['tennis'], sportPriority })).card, /notices/)
})
