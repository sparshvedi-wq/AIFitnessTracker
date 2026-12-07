import test from 'node:test'
import { ENDING_STEPS, endingSteps } from '../src/lib/ending.js'
import assert from 'node:assert/strict'
import { defaultState, normalizeState } from '../src/lib/storage.js'
import { ageChoiceForRange, ageProfile, canUseAI } from '../src/lib/ai-privacy.js'
import {
  onboardingSteps,
  nextOnboardingStep,
  ONBOARDING_VERSION,
  PAYWALL_STEPS,
  editableStep,
  REASON_BARRIERS,
  REASON_DEMO,
  REASON_OPTIONS,
} from '../src/lib/onboarding.js'
import {
  onboardingDemoPlan,
  toggleOnboardingBarrier,
  consistencyExample,
  planningTimeExample,
  isOnboardingDemo,
  pickedBarriers,
  offerPoints,
  offerPricing,
  planIngredients,
  firstWeeks,
  BARRIER_ANSWERS,
  ONBOARDING_BARRIERS,
  OFFER_PRICES,
  FIRST_SESSION_OPTIONS,
} from '../src/lib/onboarding-demo.js'
import { metaOf } from '../src/lib/catalog/index.js'
import { equipmentSatisfied, placeCapabilities } from '../src/lib/engine/eligibility.js'
import { resolvePlace } from '../src/lib/places.js'
import { planSeconds } from '../src/lib/engine/session-time.js'

const clock = { today: '2026-11-13', now: new Date('2026-11-13T12:00:00').getTime() }

test('the release lets people start training and reserves the preview paywall for development', () => {
  const p = ageProfile(defaultState().settings.training, '18+')
  for (const profile of [
    p,
    {
      ...p,
      sports: ['tennis'],
      wantsSport: true,
      location: 'home',
      hasHomeSetup: true,
      equipment: ['Dumbbells'],
      baselineMode: 'manual',
      avoidMuscles: ['Shoulders'],
    },
  ]) {
    const steps = onboardingSteps(profile)
    const preview = { previewPaywall: true }
    const previewSteps = onboardingSteps(profile, preview)
    assert.equal(steps.at(-1), 'ready-demo')
    assert.equal(nextOnboardingStep('ready-demo', profile), undefined)
    assert.ok(steps.indexOf('age') < steps.indexOf('goal'))
    assert.ok(steps.indexOf('age') < steps.indexOf('physique'))
    assert.ok(!['value-demo', ...ENDING_STEPS, ...PAYWALL_STEPS].some((step) => steps.includes(step)))
    // The paywall comes once the plan is signed and the capsule offered, before the short setup.
    assert.deepEqual(previewSteps.slice(previewSteps.indexOf('signed'), previewSteps.indexOf('starting-weights') + 1), [
      'signed',
      'capsule',
      ...endingSteps(profile),
      ...PAYWALL_STEPS,
      'starting-weights',
    ])
    assert.equal(nextOnboardingStep('signed', profile, null, preview), 'capsule')
    assert.equal(nextOnboardingStep('capsule', profile, null, preview), 'end-why')
    assert.equal(nextOnboardingStep('end-regret', profile, null, preview), 'paywall-plans')
    assert.equal(nextOnboardingStep('signed', profile), 'capsule')
    assert.equal(nextOnboardingStep('capsule', profile), 'starting-weights')
    // Most answers get a short moment straight after.
    for (const [question, moment] of [
      ['goal', 'goal-moment'],
      ['rhythm', 'rhythm-moment'],
      ['time', 'time-moment'],
      ['variety', 'variety-moment'],
    ])
      assert.equal(nextOnboardingStep(question, profile), moment)
    assert.equal(steps.includes('sport-moment'), Boolean(profile.sports.length))
    assert.equal(steps.includes('comfort-moment'), Boolean(profile.avoidMuscles?.length))
    // First run has no plan review: the plan is written, shown, then signed.
    assert.ok(!steps.includes('review'))
    // Questions that only tune the first week come after the plan.
    assert.ok(steps.indexOf('starting-weights') > steps.indexOf('signed'))
    // The photo choice after the paywall became the capsule, right after signing.
    assert.ok(!steps.includes('photo-choice'))
    assert.deepEqual(steps.slice(steps.indexOf('building-demo')), [
      'building-demo',
      'plan-ready',
      'handled',
      'projection',
      'pledge',
      'sign',
      'signed',
      'capsule',
      'starting-weights',
      ...(profile.baselineMode === 'manual' ? ['manual'] : []),
      'ready-demo',
    ])
    assert.equal(nextOnboardingStep('paywall-plans', profile, null, preview), 'starting-weights')
    assert.ok(!steps.includes('offer') && !steps.includes('time-demo') && !steps.includes('compress-demo'))
    assert.ok(isOnboardingDemo('building-demo') && isOnboardingDemo('why-demo'))
  }
})

test('ages 13 to 17 retain local onboarding and keep adult AI disabled', () => {
  const initial = { ...defaultState().settings.training, goal: 'Lose weight', baselineMode: 'photos' }
  const teen = ageProfile(initial, '13-17')
  assert.equal(teen.goal, 'General fitness')
  assert.equal(canUseAI(teen), false)
  assert.equal(nextOnboardingStep('age', teen), 'gender')
  assert.equal(nextOnboardingStep('gender', teen), 'hello')
  assert.equal(nextOnboardingStep('hello', teen), 'goal')
  // First-run teens get the on-phone workout photo, never body photos or AI.
  assert.equal(nextOnboardingStep('starting-weights', teen), 'photo-teen')
  assert.equal(onboardingSteps(teen).at(-1), 'ready-demo')
  assert.equal(canUseAI(ageProfile(initial, '18+')), true)
  assert.deepEqual(ageChoiceForRange('18+', 'unavailable'), { ageGroup: '13-17', limited: true })
  assert.deepEqual(ageChoiceForRange('18+', '13-17'), { ageGroup: '13-17', limited: false })
  assert.deepEqual(ageChoiceForRange('13-17', '18+'), { ageGroup: '13-17', limited: false })
  assert.deepEqual(ageChoiceForRange('18+', 'manual'), { ageGroup: '18+', limited: false })
})

test('why they came is asked once, answered at once, and never asked again', () => {
  const base = defaultState().settings.training
  for (const reason of Object.keys(REASON_DEMO)) {
    const profile = { ...base, onboardingReason: reason, onboardingBarriers: REASON_BARRIERS[reason] }
    const steps = onboardingSteps(profile)
    assert.deepEqual(steps.slice(0, 6), ['welcome', 'tried', 'stakes', 'adapts', 'reason', 'reason-moment'])
    // The reason doubles as the obstacle, so the obstacle question is gone.
    assert.ok(!steps.includes('barriers') && !steps.includes('fix-demo'))
    assert.deepEqual(pickedBarriers(profile), REASON_BARRIERS[reason])
    for (const id of REASON_BARRIERS[reason]) assert.ok(BARRIER_ANSWERS[id], id)
  }
  assert.deepEqual(REASON_OPTIONS.map(([id]) => id).sort(), Object.keys(REASON_DEMO).sort())
  // Questions that asked the same thing again are gone from the first run.
  const steps = onboardingSteps(base)
  for (const gone of ['problem', 'fallout', 'loop-demo', 'barriers', 'fix-demo', 'recovery-demo', 'rollover-demo', 'tally-demo', 'proof-demo', 'reason-demo', 'solution-demo'])
    assert.ok(!steps.includes(gone), gone)
  // No step appears twice.
  assert.equal(new Set(steps).size, steps.length)
  // After setup, obstacles are edited on their own and the walk ends at the plan review,
  // so a returning person never re-answers "What brought you here?" or reaches the paywall.
  for (const options of [undefined, { previewPaywall: true }]) {
    const done = onboardingSteps({ ...base, onboardingReason: 'time', completed: true, onboardingVersion: ONBOARDING_VERSION }, options)
    assert.deepEqual(done.slice(0, 3), ['welcome', 'barriers', 'solution-demo'])
    assert.deepEqual(done.slice(-2), ['building-demo', 'review'])
    for (const gone of ['reason', 'reason-moment', 'pledge', 'sign', 'ready-demo', ...PAYWALL_STEPS]) assert.ok(!done.includes(gone), gone)
  }
  // Someone who finished an older version goes through the new setup in full.
  const older = onboardingSteps({ ...base, completed: true, onboardingVersion: 1 })
  assert.ok(older.includes('reason') && !older.includes('review') && older.at(-1) === 'ready-demo')
})

test('every persuasive line is either the person’s own answer, real arithmetic or something the app does', () => {
  const p = {
    ...defaultState().settings.training,
    minutes: 45,
    onboardingBarriers: ['time', 'starting', 'unsure'],
  }
  // Obstacles are answered in the order they were picked, never invented.
  assert.deepEqual(pickedBarriers(p), ['time', 'starting', 'unsure'])
  assert.deepEqual(pickedBarriers({ ...p, onboardingBarriers: ['none'] }), [])
  assert.deepEqual(pickedBarriers({ ...p, onboardingBarriers: ['made-up'] }), [])
  for (const [id] of ONBOARDING_BARRIERS) if (id !== 'none') assert.ok(BARRIER_ANSWERS[id], id)
  const points = offerPoints(p)
  assert.equal(points.length, 4)
  assert.deepEqual(points.slice(0, 2), [BARRIER_ANSWERS.time, BARRIER_ANSWERS.starting])
  assert.equal(new Set(points).size, 4)
  assert.equal(offerPoints({ ...p, onboardingBarriers: ['none'] }).length, 4)
  // Prices: per-week figures and the saving follow from the two prices, rounded against us.
  const pricing = offerPricing()
  assert.equal(pricing.year.perWeek, '$1.15')
  assert.equal(pricing.month.perWeek, '$3.00')
  assert.ok(pricing.saving <= (1 - OFFER_PRICES.year / (OFFER_PRICES.month * 12)) * 100)
  assert.equal(pricing.saving, 61)
  assert.equal(offerPricing({ year: 120, month: 10 }).saving, 0)
  // Deciding time counted in the person's own sessions is plain division.
  const deciding = planningTimeExample(5, 3, 12, p.minutes)
  assert.equal(deciding.workouts, Math.floor(180 / 45))
  assert.equal(planningTimeExample(2, 3, 12, 90).workouts, 0)
  // The plan's ingredients quote the answers; the weeks describe behaviour, not results.
  const plan = onboardingDemoPlan(defaultState(), p, clock)
  const lines = planIngredients({ ...p, avoidMuscles: ['Shoulders'] }, plan, 'Gym')
  assert.equal(lines[0], 'Sized for 45 minutes')
  assert.ok(lines.includes('Leaving out shoulders'))
  assert.equal(lines.at(-1), 'Weights that adjust from your first session')
  assert.ok(lines.length <= 6 && lines.every(Boolean))
  assert.equal(
    planIngredients({ ...p, flexibleTime: true }, plan)[0],
    'Sized to the time you choose each day',
  )
  const weeks = firstWeeks({ ...p, firstSession: 'tomorrow' }, { startingPoint: true })
  assert.equal(weeks[0][0], 'First session, tomorrow')
  assert.match(weeks[0][1], /starting weights/)
  assert.equal(firstWeeks({ ...p, firstSession: 'unsure' })[0][0], 'First session')
  const everything = [...points, ...lines, ...weeks.flat(), ...Object.values(BARRIER_ANSWERS)].join(' ')
  // No promised results, timelines, guarantees or invented popularity.
  assert.doesNotMatch(
    everything,
    /\b(guarantee|lose \d|gain \d|\d+ ?(lb|kg|pounds)|in \d+ (days|weeks|months)|users|rated|#1)\b/i,
  )
  assert.ok(
    FIRST_SESSION_OPTIONS.some(([id]) => id === 'unsure'),
    'not committing is always an option',
  )
})

test('editing answers bypasses demonstrations and the subscription placeholder', () => {
  const p = ageProfile(defaultState().settings.training, '18+')
  assert.equal(nextOnboardingStep('goal', p, 'goal'), 'physique')
  assert.equal(nextOnboardingStep('physique', p, 'goal'), 'review')
  assert.equal(nextOnboardingStep('goal', ageProfile(p, '13-17'), 'goal'), 'review')
  assert.equal(nextOnboardingStep('time', p, 'time'), 'review')
  assert.equal(nextOnboardingStep('rhythm', p, 'rhythm'), 'review')
  assert.equal(nextOnboardingStep('barriers', p, 'barriers'), 'review')
  // Stories, the pledge and the paywall are never part of an edit.
  for (const step of ['problem', 'fallout', 'pledge', 'squeeze-demo', ...PAYWALL_STEPS])
    assert.equal(editableStep(step), false)
  assert.equal(nextOnboardingStep('variety', p, 'variety'), 'review')
})

test('Nothing right now is exclusive without losing multi-select obstacle answers', () => {
  assert.deepEqual(toggleOnboardingBarrier(['time', 'schedule'], 'none'), ['none'])
  assert.deepEqual(toggleOnboardingBarrier(['none'], 'time'), ['time'])
  assert.deepEqual(toggleOnboardingBarrier(['time'], 'schedule'), ['time', 'schedule'])
  assert.deepEqual(toggleOnboardingBarrier(['time', 'schedule'], 'time'), ['schedule'])
  assert.deepEqual(toggleOnboardingBarrier(['none'], 'none'), [])
  assert.deepEqual(toggleOnboardingBarrier(['time'], 'unknown'), ['time'])
})

test('live previews obey real equipment, time and avoidance rules without changing saved data', () => {
  const state = defaultState()
  const before = structuredClone(state)
  const p = {
    ...state.settings.training,
    location: 'home',
    equipment: ['Dumbbells'],
    avoidMuscles: ['Shoulders'],
  }
  const short = onboardingDemoPlan(state, p, { ...clock, minutes: 15 })
  const long = onboardingDemoPlan(state, p, { ...clock, minutes: 45 })
  for (const plan of [short, long]) {
    assert.ok(plan.moves.length)
    for (const move of plan.moves) {
      const meta = metaOf(move.exId)
      assert.ok(equipmentSatisfied(meta, placeCapabilities(resolvePlace(p, 'home'))))
      assert.ok(!meta.areas.includes('Shoulders'))
      assert.ok(move.name && move.muscle)
    }
    assert.ok(planSeconds(plan.items) <= plan.requestedMinutes * 60)
  }
  assert.ok(planSeconds(short.items) <= planSeconds(long.items))
  assert.deepEqual(state, before)
})

test('soreness demonstration adapts the plan without writing simulated readiness or completions', () => {
  const state = defaultState()
  const before = structuredClone(state)
  const normal = onboardingDemoPlan(state, state.settings.training, clock)
  const sore = onboardingDemoPlan(state, state.settings.training, { ...clock, sore: ['Legs', 'Glutes'] })
  assert.ok(normal.moves.some((m) => m.muscle === 'Legs'))
  assert.ok(!sore.moves.some((m) => m.muscle === 'Legs'))
  assert.deepEqual(state, before)
})

test('chart figures are reproducible scheduling examples, not invented physique outcomes', () => {
  const c = consistencyExample()
  assert.equal(c.steady.length, c.weeks)
  assert.equal(c.steadyMinutes, 15 * 2 * 8)
  assert.equal(c.occasionalMinutes, 60 * 3)
  assert.equal(c.steady.at(-1), c.steadyMinutes)
  assert.equal(c.occasional.at(-1), c.occasionalMinutes)
  assert.equal(planningTimeExample(5).minutes, 5 * 3 * 12)
  assert.equal(planningTimeExample(5).hours, 3)
  assert.equal(planningTimeExample(-2).minutes, 0)
  assert.ok(planningTimeExample(Infinity, Infinity, Infinity).hours <= (30 * 7 * 52) / 60)
})

test('drafts can resume the plan or placeholder without forcing existing users back through setup', () => {
  for (const step of ['why-demo', 'barrier-demo', 'commit', 'building-demo', 'review', 'offer']) {
    const state = defaultState()
    state.settings.training.onboardingDraft = {
      step,
      profile: { ...state.settings.training, onboardingBarriers: ['time'], variety: 'familiar' },
    }
    const restored = normalizeState(JSON.parse(JSON.stringify(state)))
    assert.equal(restored.settings.training.completed, false)
    assert.equal(restored.settings.training.onboardingDraft.step, step)
    assert.deepEqual(restored.settings.training.onboardingDraft.profile.onboardingBarriers, ['time'])
  }
  const existing = normalizeState({
    settings: { training: { completed: true, onboardingVersion: ONBOARDING_VERSION } },
  })
  assert.equal(existing.settings.training.completed, true)
  assert.equal(existing.settings.training.onboardingVersion, 2)
})
