import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { defaultState, normalizeState } from '../src/lib/storage.js'
import {
  onboardingSteps,
  onboardingStage,
  chapterFills,
  chapterRecap,
  nextOnboardingStep,
  onboardingResponse,
  shouldShowOnboardingResponse,
  restoredOnboardingResponse,
  ONBOARDING_VERSION,
} from '../src/lib/onboarding.js'
import { ONBOARDING_ART, onboardingScene } from '../src/lib/onboarding-art.js'

test('onboarding chapters stay ordered across optional branches', () => {
  const base = defaultState().settings.training
  for (const location of ['gym', 'home', 'on-the-go'])
    for (const hasHomeSetup of [false, true])
      for (const sports of [[], ['tennis', 'soccer']])
        for (const equipment of [[], ['Dumbbells', 'Bench']])
          for (const baselineMode of ['photos', 'manual']) {
            const p = { ...base, location, hasHomeSetup, sports, equipment, baselineMode, onboardingReason: 'consistency' }
            const steps = onboardingSteps(p)
            // The hook, why they came and its answer, then how Tally bends, then the questions.
            assert.deepEqual(steps.slice(0, 6), ['welcome', 'reason', 'reason-demo', 'solution-demo', 'age', 'goal'])
            // Before a reason is picked there is no demo to answer it yet.
            assert.deepEqual(onboardingSteps({ ...p, onboardingReason: undefined }).slice(0, 3), ['welcome', 'reason', 'solution-demo'])
            // Chapters only ever move forward, whatever branches an answer adds.
            assert.ok(
              steps.every((s, i) => !i || onboardingStage(s).index >= onboardingStage(steps[i - 1]).index),
            )
            assert.equal(
              steps.includes('home-loads'),
              Boolean((location === 'home' || hasHomeSetup) && equipment.includes('Dumbbells')),
            )
          }
})

test('home equipment and weight sizes are separate, including editing a setup from the review', () => {
  const p = { ...defaultState().settings.training, hasHomeSetup: true, equipment: ['Dumbbells'] }
  assert.equal(nextOnboardingStep('equipment', p, 'location'), 'home-loads')
  assert.equal(nextOnboardingStep('home-loads', p, 'location'), 'review')
  assert.equal(nextOnboardingStep('equipment', { ...p, equipment: [] }, 'location'), 'review')
})

test('responses use actual choices, and no recap screen interrupts the questions', () => {
  const p = { ...defaultState().settings.training, minutes: 45, goal: 'Get stronger' }
  assert.equal(onboardingResponse('time', p)[0], '45 minutes.')
  assert.equal(onboardingResponse('goal', p)[0], 'Let’s get stronger.')
  // The workout under each question shows what an answer changed instead.
  for (const step of onboardingSteps({ ...p, wantsSport: true, sports: ['tennis'] })) {
    assert.equal(shouldShowOnboardingResponse(step, p), false, step)
    assert.equal(chapterRecap(step, p), null, step)
  }
  // A recap saved in an older draft resumes as the question itself.
  for (const draft of [undefined, null, {}, { responseFor: 'about' }, { step: 'about', responseFor: 'about' }])
    assert.equal(restoredOnboardingResponse(draft, p), null)
  const state = normalizeState({
    settings: { training: { ...p, onboardingDraft: { step: 'about', responseFor: 'about', profile: p } } },
  })
  assert.equal(state.settings.training.onboardingDraft.responseFor, 'about')
})

test('the six chapter segments fill in order and never run backwards', () => {
  for (const p of [
    defaultState().settings.training,
    {
      ...defaultState().settings.training,
      wantsSport: true,
      sports: ['tennis'],
      location: 'home',
      hasHomeSetup: true,
      equipment: ['Dumbbells'],
      baselineMode: 'manual',
    },
  ]) {
    const steps = onboardingSteps(p).filter((s) => s !== 'welcome')
    let before = -1
    for (const step of steps) {
      const fills = chapterFills(step, p)
      assert.equal(fills.length, 6)
      const here = onboardingStage(step).index
      assert.ok(
        fills.slice(0, here).every((f) => f === 1) && fills.slice(here + 1).every((f) => f === 0),
        step,
      )
      assert.ok(fills[here] > 0 && fills[here] <= 1, step)
      const total = fills.reduce((n, f) => n + f, 0)
      // The plan-ready screen completes the bar; the paywall keeps it full.
      assert.ok(
        step.startsWith('paywall') ? total === before : total > before,
        `${step}: ${total} after ${before}`,
      )
      before = total
      // The recap completes the chapter.
      if (shouldShowOnboardingResponse(step, p)) assert.equal(chapterFills(step, p, true)[here], 1)
    }
    assert.deepEqual(chapterFills('ready-demo', p), [1, 1, 1, 1, 1, 1])
  }
})

test('every onboarding scene resolves to a packaged asset, with sensible no-sport and bodyweight responses', () => {
  const base = {
    ...defaultState().settings.training,
    hasHomeSetup: true,
    equipment: ['Dumbbells'],
    sports: ['tennis'],
    baselineMode: 'manual',
  }
  for (const step of [...onboardingSteps(base), 'movement'])
    assert.ok(ONBOARDING_ART[onboardingScene(step, base)])
  assert.equal(onboardingScene('sports', { sports: [] }, true), 'rhythm')
  assert.equal(onboardingScene('equipment', { equipment: [] }, true), 'time')
  const manifest = JSON.parse(readFileSync(new URL('../docs/onboarding/mannequin-art.json', import.meta.url)))
  for (const row of manifest.records) {
    const file = readFileSync(new URL(`../public/onboarding/${row.file}`, import.meta.url))
    assert.equal(createHash('sha256').update(file).digest('hex'), row.sha256)
  }
  for (const path of Object.values(ONBOARDING_ART))
    assert.ok(manifest.records.some((r) => path.endsWith(r.file)))
})

test('system appearance is the default without changing saved appearance or forcing completed users through setup', () => {
  assert.equal(defaultState().settings.theme, 'system')
  const old = normalizeState({
    settings: { theme: 'light', training: { completed: true, onboardingVersion: ONBOARDING_VERSION } },
  })
  assert.equal(old.settings.theme, 'light')
  assert.equal(old.settings.training.completed, true)
  assert.equal(old.settings.training.onboardingVersion, ONBOARDING_VERSION)
})
