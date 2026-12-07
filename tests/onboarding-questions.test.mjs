// Every question is short, with at most a few words of help, the restart
// loop only shows for people who said plans fall apart, and each act 1 demo
// runs the real planner without touching saved data.
import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultState } from '../src/lib/storage.js'
import { editableStep, onboardingSteps } from '../src/lib/onboarding.js'
import { DOCK_STEPS, dockChips } from '../src/lib/plan-dock.js'
import { FALLOUT_OPTIONS, PLAN_STUDY, QUESTION_COPY, falloutStep } from '../src/lib/onboarding-questions.js'
import {
  CTA_WAIT,
  OWN_CTA_STEPS,
  STORY_STEPS,
  energyDemo,
  firstSession,
  goalMuscles,
  guideDemo,
  placesDemo,
  recentDemo,
  swapDemo,
  warmupDemo,
} from '../src/lib/onboarding-story.js'
import { metaOf } from '../src/lib/catalog/index.js'
import { equipmentSatisfied, placeCapabilities } from '../src/lib/engine/eligibility.js'
import { resolvePlace } from '../src/lib/places.js'

const clock = { today: '2026-11-16', now: new Date('2026-11-16T12:00:00').getTime() }

test('every question in the flow is short, with at most a few words of help', () => {
  const p = {
    ...defaultState().settings.training,
    onboardingProblem: 'often',
    onboardingBarriers: ['unsure'],
    wantsSport: true,
    sports: ['tennis'],
    hasHomeSetup: true,
    equipment: ['Dumbbells'],
    location: 'on-the-go',
  }
  // The first run's questions live in the Ink screens; the returning walk keeps QUESTION_COPY.
  for (const baselineMode of ['photos', 'manual']) {
    for (const step of onboardingSteps({ ...p, baselineMode, completed: true, onboardingVersion: 2 })) {
      if (STORY_STEPS.includes(step) || step.endsWith('-demo') || ['review', 'photos', 'barriers'].includes(step)) continue
      const copy = QUESTION_COPY[step]
      assert.ok(copy, step)
      const [question, why] = copy
      assert.ok(question.endsWith('?') || step === 'manual', step)
      assert.ok(question.length <= 32, `${step}: ${question}`)
      assert.ok(why == null || why.length <= 28, `${step}: ${why}`)
    }
  }
})

test('one question per screen, none asked twice', () => {
  const base = defaultState().settings.training
  for (const p of [base, { ...base, onboardingReason: 'time', wantsSport: true, sports: ['tennis'], baselineMode: 'manual' }]) {
    const steps = onboardingSteps(p)
    assert.equal(new Set(steps).size, steps.length)
    // "Has a plan fallen apart?" and "What gets in your way?" repeated "What brought you here?".
    for (const gone of ['problem', 'fallout', 'loop-demo', 'barriers']) assert.ok(!steps.includes(gone), gone)
  }
  assert.equal(editableStep('reason'), false)
  assert.equal(editableStep('starting-weights'), false)
  assert.equal(editableStep('fallout'), false)
  // Older drafts that stopped on the restart loop still name every answer.
  for (const [id] of FALLOUT_OPTIONS) assert.notEqual(falloutStep(id), 'Fall behind')
  assert.equal(new Set(FALLOUT_OPTIONS.map(([id]) => falloutStep(id))).size, FALLOUT_OPTIONS.length)
})

test('the research screen quotes one study, and its figures stay in range', () => {
  assert.ok(PLAN_STUDY.planned > PLAN_STUDY.others * 2, 'the lede says more than twice as likely')
  assert.ok(PLAN_STUDY.planned <= 100 && PLAN_STUDY.others > 0)
  assert.match(PLAN_STUDY.source, /2002/)
})

test('act 1 demos run the real planner for every place, within the equipment there', () => {
  const state = defaultState()
  const before = structuredClone(state)
  for (const location of ['gym', 'home', 'on-the-go']) {
    const p = { ...state.settings.training, location, sports: ['tennis'] }
    assert.ok(goalMuscles(state, p, clock).length >= 2, location)
    const places = placesDemo(state, p, clock)
    assert.equal(places[0].id, location)
    assert.equal(new Set(places.map((x) => x.id)).size, places.length)
    for (const place of places) {
      assert.ok(place.moves.length, `${location} ${place.id}`)
      for (const m of place.moves)
        assert.ok(equipmentSatisfied(metaOf(m.exId), placeCapabilities(resolvePlace(p, place.id))), m.exId)
    }
    const swap = swapDemo(state, p, clock)
    assert.ok(swap && swap.from.exId !== swap.to.exId && swap.from.muscle === swap.to.muscle, location)
    const guide = guideDemo(state, p, clock)
    assert.ok(guide.name && guide.cue, location)
    const recent = recentDemo(state, p, clock)
    assert.equal(recent.chest.length, 3)
    assert.ok(recent.chest[0] < recent.chest[2], 'chest recovers over the days')
    assert.equal(recent.chestToday, false, 'the day after a chest session, chest rests')
    const warm = warmupDemo(p)
    assert.ok(warm[5].length && warm[15].length >= warm[5].length)
    const usual = energyDemo(state, p, clock)
    const sore = energyDemo(state, p, { ...clock, energy: 'low', sore: 'Legs' })
    assert.ok(usual.some((m) => m.muscle === 'Legs') && !sore.some((m) => m.muscle === 'Legs'))
    assert.ok(firstSession(state, p, clock).moves.length)
  }
  assert.deepEqual(state, before)
})

test('every demo holds Continue long enough to see it, and no question waits', () => {
  const base = defaultState().settings.training
  const variants = [
    { ...base, onboardingReason: 'lift', wantsSport: true, sports: ['tennis'] },
    { ...base, onboardingReason: 'time', baselineMode: 'manual' },
    { ...base, onboardingReason: 'places' },
    { ...base, onboardingReason: 'consistency' },
  ]
  const demos = new Set()
  for (const p of variants)
    for (const step of onboardingSteps(p))
      if (step.endsWith('-demo') && !OWN_CTA_STEPS.includes(step)) demos.add(step)
  for (const step of demos) assert.ok(CTA_WAIT[step] >= 1000 && CTA_WAIT[step] <= 3500, step)
  for (const step of Object.keys(CTA_WAIT)) {
    assert.ok(step.endsWith('-demo'), `${step} is a question; answers never wait`)
    assert.ok(STORY_STEPS.includes(step), step)
  }
})

test('the workout under each question only names answers already given', () => {
  const base = { ...defaultState().settings.training, goal: 'Build muscle', minutes: 45, location: 'gym', onboardingAgeConfirmed: true }
  const ids = (step, p = base) => dockChips(step, p).map((c) => c.id)
  // On the first question only the goal is known; nothing else reads as an answer yet.
  assert.deepEqual(ids('goal'), ['goal'])
  assert.deepEqual(ids('experience'), ['goal', 'experience'])
  assert.deepEqual(ids('time'), ['goal', 'experience', 'time'])
  assert.deepEqual(ids('variety', { ...base, variety: 'balanced' }), ['goal', 'experience', 'time', 'place', 'comfort', 'sport', 'variety'])
  // The chip this question sets is the lit one, and only that one.
  for (const step of DOCK_STEPS) assert.ok(dockChips(step, { ...base, variety: 'balanced' }).filter((c) => c.on).length <= 1, step)
  assert.equal(dockChips('time', base).find((c) => c.on).text, '45 min')
  assert.equal(dockChips('sports', { ...base, wantsSport: true, sports: [] }).find((c) => c.id === 'sport').text, 'A sport')
  assert.equal(dockChips('comfort', { ...base, avoidMuscles: ['Shoulders'] }).find((c) => c.id === 'comfort').text, 'Easy on shoulders')
  // Every question with the workout under it is one the flow can show.
  const all = onboardingSteps({ ...base, location: 'home', hasHomeSetup: true, equipment: ['Dumbbells'], wantsSport: true, sports: ['tennis'] })
  for (const step of DOCK_STEPS.filter((s) => s !== 'home' && s !== 'movement')) assert.ok(all.includes(step), step)
})
