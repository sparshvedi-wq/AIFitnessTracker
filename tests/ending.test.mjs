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
    'end-day',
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

test('Imagine carries multiple outfit, motivation, and people choices through the story', () => {
  const p = teen({ goal: 'General fitness', story: { who: ['team', 'family', 'me'], why: [1, 2], wear: ['team', 'everyday'] } })
  for (const profile of [p, adult(52, { ...p, ageGroup: '18+', exactAge: 52 })]) {
    const story = endingStory(profile, { name: 'River' })
    assert.ok(endingSteps(profile).includes('end-wear'))
    assert.match(story['end-wear-dream'].say.join(' '), /team kit and an everyday outfit/)
    assert.match(story['end-them'].big, /River/)
  }
  const story = endingStory(p)
  assert.match(story['end-them'].say.join(' '), /your team and your family/)
  assert.match(story['end-feel'].big, /what you enjoy/)
  const sportFirst = endingStory({ ...p, sports: ['soccer'], sportPriority: 'sport' })
  assert.match(sportFirst['end-feel'].big, /your sport/)
  assert.equal(sportFirst['end-wear-dream'].say[0], story['end-wear-dream'].say[0])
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

test('Imagine and the offer reflect the main obstacle, with tryouts taking precedence in the scene', () => {
  const comeback = endingStory(adult(29, { onboardingReason: 'consistency' }))
  assert.match(comeback['end-day'].say[0], /busy week/)
  assert.match(comeback.pay.title, /come back/)
  const tryouts = endingStory(teen({ onboardingReason: 'time', targetBy: 'event', targetEvent: 'tryouts' }))
  assert.match(tryouts['end-day'].say.join(' '), /name gets called.*step forward/)
  assert.match(tryouts.pay.title, /room for yourself/)
})

test('wardrobe scenes follow selected outfits and use fewer beats in the older age bands', () => {
  const story = { wear: ['crop', 'leggings', 'swim'], long: 'year' }
  const young = endingStory(adult(24, { gender: 'Woman', story }))
  const older = endingStory(adult(65, { gender: 'Woman', story }))
  const minor = endingStory(teen({ story }))
  assert.match(young['end-wear-dream'].say[0], /crop top.*leggings.*bikini/)
  assert.match(minor['end-wear-dream'].say[0], /crop top.*leggings.*swimsuit/)
  assert.ok(older['end-wear-dream'].say.length < young['end-wear-dream'].say.length)
  assert.equal(young['end-heard'].say[0], 'About a year now.')
})

test('wardrobe choices and Imagine stay consistent across ages and gender answers', () => {
  for (const person of [adult(24), adult(38), adult(65), teen({ gender: 'Man' })]) {
    const options = wearOptions(person)
    assert.ok(options.some(([id]) => id === 'compression'))
    assert.ok(options.some(([id]) => id === 'tee'))
    assert.ok(options.some(([id]) => id === 'shirtless'))
    assert.ok(!options.some(([id]) => id === 'crop' || id === 'leggings'))
    const scene = endingStory({ ...person, story: { wear: ['crop', 'compression', 'tee'] } })['end-wear-dream']
    assert.match(scene.say[0], /compression shirt and your favorite T-shirt/)
    assert.doesNotMatch(scene.say[0], /crop top/)
    const mixed = endingStory({ ...person, story: { wear: ['tee', 'shirtless', 'trunks'] } })['end-wear-dream']
    assert.equal(mixed.say[0], 'Picture wearing your favorite T-shirt, or going shirtless on a warm day.')
    const shirtless = endingStory({ ...person, story: { wear: ['shirtless'] } })['end-wear-dream']
    assert.equal(shirtless.say[0], 'Picture going shirtless on a warm day.')
  }
  for (const gender of ['Non-binary', 'Prefer not to say']) {
    assert.ok(wearOptions(teen({ gender })).some(([id]) => id === 'tee'))
  }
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
