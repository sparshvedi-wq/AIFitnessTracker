import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  AGE_OPTIONS,
  SETTINGS_AGE_OPTIONS,
  ageChoiceForRange,
  canUseAI,
  isAgeBlocked,
} from '../src/lib/ai-privacy.js'
import { AGE_BANDS } from '../src/lib/ending.js'
import { beforeAgeConfirmation, onboardingSteps, ONBOARDING_VERSION } from '../src/lib/onboarding.js'
import { firstRunStep } from '../src/lib/onboarding-ink.js'
import { defaultState } from '../src/lib/storage.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('the first age question stays neutral: under 13 is still an answer', () => {
  assert.equal(AGE_BANDS[0][2], 'under-13')
  assert.ok(AGE_OPTIONS.some(([id]) => id === 'under-13'))
})

test('under 13 closes the app, and only under 13 does', () => {
  assert.equal(isAgeBlocked({ onboardingAgeConfirmed: true, ageGroup: 'under-13' }), true)
  // Picking another age afterwards doesn't reopen it.
  assert.equal(isAgeBlocked({ onboardingAgeConfirmed: true, ageGroup: '18+', ageBlocked: true }), true)
  for (const training of [
    {},
    null,
    { onboardingAgeConfirmed: true, ageGroup: '13-17' },
    { onboardingAgeConfirmed: true, ageGroup: '18+' },
    // An unconfirmed default isn't an answer.
    { onboardingAgeConfirmed: false, ageGroup: 'under-13' },
  ])
    assert.equal(isAgeBlocked(training), false)
})

test('an under-13 device range wins over the age they picked', () => {
  assert.equal(ageChoiceForRange('18+', 'under-13').ageGroup, 'under-13')
  assert.equal(ageChoiceForRange('13-17', 'under-13').ageGroup, 'under-13')
})

test('settings offer only the ages Tally is for, and AI stays adult only', () => {
  assert.deepEqual(
    SETTINGS_AGE_OPTIONS.map(([id]) => id),
    ['13-17', '18+'],
  )
  assert.equal(canUseAI({ onboardingAgeConfirmed: true, ageGroup: '13-17' }), false)
  assert.equal(canUseAI({ onboardingAgeConfirmed: true, ageGroup: '18+' }), true)
})

test('renamed draft screens still stop at age confirmation', () => {
  const profile = defaultState().settings.training
  const steps = onboardingSteps(profile)
  assert.equal(firstRunStep('photo-demo'), 'building-demo')
  assert.equal(beforeAgeConfirmation(firstRunStep('photo-demo'), steps, profile), 'age')
  assert.equal(beforeAgeConfirmation('reason', steps, profile), 'reason')
})

test('returning teens and unconfirmed profiles cannot reopen body-photo or physique setup', () => {
  const completed = { ...defaultState().settings.training, completed: true, onboardingVersion: ONBOARDING_VERSION, baselineMode: 'photos' }
  for (const profile of [completed, { ...completed, ageGroup: '13-17', onboardingAgeConfirmed: true }]) {
    const steps = onboardingSteps(profile)
    for (const denied of ['photos', 'photo-demo', 'photo-choice', 'physique']) assert.ok(!steps.includes(denied), denied)
  }
  assert.ok(onboardingSteps({ ...completed, ageGroup: '18+', onboardingAgeConfirmed: true }).includes('photos'))
})

test('the app checks the block before anything else renders', () => {
  const app = read('src/App.jsx')
  assert.match(app, /if \(isAgeBlocked\(state\.settings\.training\)\) return <AgeBlocked \/>/)
  for (const file of [
    'src/components/training/TrainingProfile.jsx',
    'src/components/training/PersonalSettings.jsx',
  ])
    assert.match(read(file), /ageBlocked: true/)
})

test('a tap on Under 13 asks first: only "Yes, I’m under 13" locks the app', () => {
  const age = read('src/components/training/InkTarget.jsx')
  // The option opens the question; it never calls pickAge itself.
  assert.match(age, /group === 'under-13' \? setAsking\(true\) : pickAge\(group, id\)/)
  assert.match(age, /You picked Under 13\./)
  assert.match(age, /onClick=\{fresh\(\(\) => pickAge\('under-13', 'under-13'\)\)\}/)
  assert.match(age, /No, go back/)
  // Editing a profile later doesn't offer Under 13 at all.
  assert.match(read('src/components/training/TrainingProfile.jsx'), /options=\{SETTINGS_AGE_OPTIONS\.map/)
})
