import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CHANNEL, RESPONSE_EVENT } from '../expo/src/protocol.js'
import { createDeviceService } from '../expo/src/device-service.ts'

// A phone in the test: the native bridge talks to the real device service.
const keyed = new Map()
const service = createDeviceService({
  load: async (key) => keyed.get(key) ?? null,
  save: async (key, value) => keyed.set(key, value),
  remove: async (key) => keyed.delete(key),
  saveStatus: () => {},
})
let exported = null
const host = new EventTarget()
host.ReactNativeWebView = {
  postMessage(raw) {
    const { id, method, payload } = JSON.parse(raw)
    const work =
      method === 'backup.export' ? Promise.resolve((exported = payload.raw, null)) : service.handle(method, payload)
    work.then(
      (result) => host.dispatchEvent(new CustomEvent(RESPONSE_EVENT, { detail: { channel: CHANNEL, id, result } })),
      (e) => host.dispatchEvent(new CustomEvent(RESPONSE_EVENT, { detail: { channel: CHANNEL, id, error: e.message } })),
    )
  },
}
// The bridge reads `window` once, when native.js loads: set it up first.
globalThis.window = host
const { PHOTO_AI_STEPS, TEEN_PHOTO_STEPS, nextOnboardingStep, onboardingStage, onboardingSteps } = await import(
  '../src/lib/onboarding.js'
)
const { DEFAULT_PROFILE } = await import('../src/lib/planner.js')
const { ageProfile } = await import('../src/lib/ai-privacy.js')
const { saveWorkoutPhoto, loadWorkoutPhoto, deleteWorkoutPhoto } = await import('../src/lib/workout-photo.js')
const { exportData, prepareBackupRestore, validateBackup } = await import('../src/lib/backup.js')
const { defaultState } = await import('../src/lib/storage.js')

const jpeg = 'data:image/jpeg;base64,' + 'A'.repeat(200)
const base = { ...DEFAULT_PROFILE, onboardingAgeConfirmed: true, baselineMode: 'photos' }
const teen = ageProfile(base, '13-17')
const adult = ageProfile(base, '18+')

test('first-run teens get the workout photo in place of body photos, and never any AI step', () => {
  const steps = onboardingSteps(teen)
  const at = steps.indexOf('photo-teen')
  assert.ok(at > steps.indexOf('starting-weights'))
  assert.equal(steps[at + 1], 'ready-demo')
  for (const s of ['photo-choice', 'photos', 'manual', 'photo-teen-saved', ...PHOTO_AI_STEPS])
    assert.ok(!steps.includes(s), s)
  // The saved screen only exists once there's a photo.
  const saved = onboardingSteps({ ...teen, firstWorkoutPhoto: { id: 'p1', date: '2026-12-06' } })
  assert.deepEqual(saved.slice(saved.indexOf('photo-teen'), saved.indexOf('photo-teen') + 3), [
    ...TEEN_PHOTO_STEPS,
    'ready-demo',
  ])
  assert.ok(!saved.some((s) => PHOTO_AI_STEPS.includes(s)))
  // "Not now": straight on to day one.
  assert.equal(nextOnboardingStep('photo-teen', { ...teen, baselineMode: 'none', firstWorkoutPhoto: null }), 'ready-demo')
  // Same chapter as the rest of setup, so the progress never jumps back.
  for (const s of TEEN_PHOTO_STEPS) assert.equal(onboardingStage(s).index, onboardingStage('ready-demo').index)
})

test('adults, returning teens and under-13s never see the teen photo steps', () => {
  for (const p of [
    adult,
    { ...adult, baselineMode: 'none' },
    { ...teen, completed: true, onboardingVersion: 2 },
    ageProfile(base, 'under-13'),
    { ...DEFAULT_PROFILE },
  ])
    assert.ok(!onboardingSteps(p).some((s) => TEEN_PHOTO_STEPS.includes(s)))
  assert.ok(onboardingSteps(adult).includes('capsule'))
})

test('the screens say what the design says, and nothing in them reaches a server', () => {
  const ink = readFileSync(new URL('../src/components/training/InkOnboarding.jsx', import.meta.url), 'utf8')
  for (const step of TEEN_PHOTO_STEPS) assert.ok(ink.includes(`'${step}':`), step)
  const screens = readFileSync(new URL('../src/components/training/InkTeenPhoto.jsx', import.meta.url), 'utf8')
  for (const words of [
    'Workout one',
    'Snap your first workout?',
    'Your shoes, your gym, your crew. It stays on your phone.',
    'Take a photo',
    'Not now',
    'First one saved.',
  ])
    assert.ok(screens.includes(words), words)
  const store = readFileSync(new URL('../src/lib/workout-photo.js', import.meta.url), 'utf8')
  for (const source of [screens, store])
    assert.doesNotMatch(source, /fetch\(|postAppJSON|photoRequest|runPhotoReview|photo-review|app-api|ai-privacy/)
  const progress = readFileSync(new URL('../src/pages/Progress.jsx', import.meta.url), 'utf8')
  assert.match(progress, /<FirstWorkoutPhoto photo=\{state\.settings\.training\.firstWorkoutPhoto\}/)
})

test('the photo is kept on the phone as one image, apart from check-in previews', async () => {
  await saveWorkoutPhoto('first1', jpeg)
  assert.deepEqual(JSON.parse(keyed.get('tally:photo:first1')), { moment: jpeg })
  assert.equal(await loadWorkoutPhoto('first1'), jpeg)
  await assert.rejects(saveWorkoutPhoto('first1', 'data:image/png;base64,AAAA'))
  await assert.rejects(service.handle('photos.save', { id: 'x', previews: { moment: jpeg, front: jpeg } }))
  await assert.rejects(service.handle('photos.save', { id: 'x', previews: { moment: 'javascript:1' } }))
  await deleteWorkoutPhoto('first1')
  assert.equal(await loadWorkoutPhoto('first1'), null)
})

test('a backup carries the photo, and a restore puts it back on the phone', async () => {
  await saveWorkoutPhoto('first2', jpeg)
  const state = defaultState()
  state.settings.training = { ...state.settings.training, ...teen, firstWorkoutPhoto: { id: 'first2', date: '2026-12-06' } }
  await exportData(state)
  const data = validateBackup(JSON.parse(exported))
  assert.equal(data.settings.training.firstWorkoutPhoto.image, jpeg)
  // Without photos, only the tag travels.
  await exportData(state, { includePhotos: false })
  assert.equal(JSON.parse(exported).settings.training.firstWorkoutPhoto.image, undefined)

  await deleteWorkoutPhoto('first2')
  const restored = await prepareBackupRestore(data, [])
  assert.deepEqual(restored.state.settings.training.firstWorkoutPhoto, { id: 'first2', date: '2026-12-06' })
  assert.equal(await loadWorkoutPhoto('first2'), jpeg)

  const bad = structuredClone(data)
  bad.settings.training.firstWorkoutPhoto.image = 'data:text/html;base64,AAAA'
  assert.throws(() => validateBackup(bad))
  bad.settings.training.firstWorkoutPhoto = { id: '../x', date: '2026-12-06' }
  assert.throws(() => validateBackup(bad))
})

test('restoring on the same phone keeps the time capsule pointing at its sealed photos', async () => {
  const previews = { front: jpeg, side: jpeg, back: jpeg }
  const capsule = { sealedOn: '2026-12-06', opensOn: '2027-03-06' }
  const data = {
    ...defaultState(),
    settings: {
      ...defaultState().settings,
      training: {
        ...adult,
        baselinePhotoId: 'cap1',
        photoCapsule: { want: true, checkinId: 'cap1', ai: 'no', ...capsule },
      },
    },
    checkins: [{ id: 'cap1', date: '2026-12-06', createdAt: 1, previews, capsule }],
  }
  // The same check-in is already on this phone, so the restored copy gets a new id.
  const restored = await prepareBackupRestore(data, [{ id: 'cap1' }])
  const [checkin] = restored.state.checkins
  assert.notEqual(checkin.id, 'cap1')
  assert.equal(restored.state.settings.training.photoCapsule.checkinId, checkin.id)
  assert.equal(restored.state.settings.training.baselinePhotoId, checkin.id)
  assert.deepEqual(restored.previews[checkin.id], previews)
})
