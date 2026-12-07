// The photo time capsule, the first imagine's weeks, and who-it's-for wording.
import test from 'node:test'
import assert from 'node:assert/strict'
import { capsuleOf, capsuleOpensOn, daysBetween, isSealed } from '../src/lib/capsule.js'
import { keptPreviewIds } from '../src/lib/photo-store.js'
import { endingStory, targetMoment, weeksToSummer } from '../src/lib/ending.js'
import { onboardingSteps } from '../src/lib/onboarding.js'
import { historyTimeline } from '../src/lib/history-insights.js'
import { defaultState } from '../src/lib/storage.js'

const adult = (more = {}) => ({
  onboardingAgeConfirmed: true,
  ageGroup: '18+',
  exactAge: 26,
  gender: 'Woman',
  goal: 'Build muscle',
  sports: [],
  ...more,
})

test('a capsule opens three months on, the same date, clamped to the month', () => {
  assert.equal(capsuleOpensOn('2026-12-07'), '2027-03-07')
  assert.equal(capsuleOpensOn('2026-11-30'), '2027-02-28')
  assert.equal(daysBetween('2026-12-07', '2027-03-07'), 90)
})

test('a capsule stays sealed until its date, or until opened early', () => {
  const c = { id: 'c', createdAt: 1, capsule: { sealedOn: '2026-12-07', opensOn: '2027-03-07' } }
  assert.equal(isSealed(c, '2027-03-06'), true)
  assert.equal(isSealed(c, '2027-03-07'), false)
  assert.equal(isSealed({ ...c, capsule: { ...c.capsule, openedOn: '2026-12-20' } }, '2026-12-21'), false)
  assert.equal(isSealed({ id: 'x' }, '2026-12-21'), false)
  assert.equal(capsuleOf([{ id: 'x', createdAt: 5 }, c]).id, 'c')
})

test('capsule photos are never dropped to make room for newer ones', () => {
  const capsule = { id: 'cap', createdAt: 1, capsule: { sealedOn: '2026-12-07', opensOn: '2027-03-07' } }
  const later = Array.from({ length: 40 }, (_, i) => ({ id: 'p' + i, createdAt: 10 + i }))
  const kept = keptPreviewIds([capsule, ...later])
  assert.ok(kept.includes('cap'))
  assert.ok(kept.includes('p39'))
})

test('the capsule is offered to adults right after signing, never to teens', () => {
  const steps = onboardingSteps(adult(), { previewPaywall: true })
  assert.equal(steps[steps.indexOf('signed') + 1], 'capsule')
  const teen = onboardingSteps({ ...adult(), ageGroup: '13-17', exactAge: undefined }, { previewPaywall: true })
  assert.ok(!teen.some((s) => s.startsWith('capsule')))
  // Started but not yet sealed: the photos come next, nothing else yet.
  const started = onboardingSteps(adult({ photoCapsule: { want: true } }))
  assert.deepEqual(started.slice(started.indexOf('capsule'), started.indexOf('capsule') + 3), ['capsule', 'photos', 'starting-weights'])
})

test('the first imagine names the day once and counts weeks only when the date is known', () => {
  assert.equal(weeksToSummer('2026-12-07'), 28)
  assert.equal(weeksToSummer('2027-06-21'), 52)
  const summer = targetMoment(adult({ targetBy: 'summer' }), '2027-03-15')
  assert.deepEqual([summer.name, summer.line], ['Summer', '14 weeks of training'])
  const event = targetMoment(adult({ targetBy: 'event', targetEvent: 'spring-break' }), '2026-12-07')
  assert.deepEqual([event.name, event.weeks], ['Spring break', 0])
  assert.equal(targetMoment(adult({ targetBy: 'event', targetEvent: 'other' }), '2026-12-07').name, 'The big day')
  assert.equal(targetMoment(adult({ targetBy: 'soon' }), '2026-12-07').name, 'Week one')
})

test('who it’s for talks about the people, never about sharing the outfit', () => {
  const story = (who, more = {}) =>
    endingStory(adult({ story: { version: 99, who, wear: ['crop'] }, ...more }), { name: 'Sam Lee' })['end-them']
  const partner = story('partner')
  assert.equal(partner.say[0], 'Your partner is right there with you.')
  assert.equal(partner.big, 'This one’s yours, Sam.')
  assert.equal(partner.initial, 'S')
  assert.deepEqual(partner.people, ['Your partner'])
  const teenTwo = endingStory(
    { ...adult(), ageGroup: '13-17', exactAge: undefined, story: { who: ['team', 'family'] } },
    { name: '' },
  )['end-them']
  assert.equal(teenTwo.say[0], 'Your team and your family are right there with you.')
  assert.equal(teenTwo.big, 'This one’s yours.')
  for (const who of ['partner', 'friends', 'family', 'kids', 'me'])
    assert.doesNotMatch(story(who).say.join(' '), /share/i)
  assert.equal(story('me').say[0], 'You’re proud of yourself.')
})

test('history leaves a sealed capsule out until it opens', () => {
  const state = defaultState()
  state.settings.training = { ...state.settings.training, ...adult() }
  const capsule = { sealedOn: '2026-12-07', opensOn: '2027-03-07' }
  state.checkins = [
    { id: 'cap', date: '2026-12-07', createdAt: 1, capsule },
    { id: 'later', date: '2026-12-20', createdAt: 2 },
  ]
  const ids = (today) => historyTimeline(state, today, { days: 0 }).rows.map((r) => r.id)
  assert.deepEqual(ids('2027-01-01'), ['later'])
  assert.equal(historyTimeline(state, '2027-01-01').photos, 1)
  // On its date, or opened early, it shows like any other check-in.
  assert.deepEqual(ids('2027-03-07'), ['later', 'cap'])
  state.checkins[0] = { ...state.checkins[0], capsule: { ...capsule, openedOn: '2027-01-01' } }
  assert.deepEqual(ids('2027-01-01'), ['later', 'cap'])
})
