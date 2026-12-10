// Export/import all app data as a JSON file for backup & restore.

import { isNativeApp, nativeRequest } from './native.js'
import { todayKey } from './date.js'
import { MAX_SNAPSHOT, validateSnapshot } from '../../expo/src/protocol.js'
import { normalizeState } from './storage.js'
import { buildDailyPlan } from './planner.js'
import { PHOTO_ANGLES } from './photos.js'
import { deletePreviews, keptPreviewIds, loadPreviews, savePreviews } from './photo-store.js'
import { uid } from './id.js'
import { loadWorkoutPhoto, saveWorkoutPhoto, validMoment } from './workout-photo.js'
import { photoReviewSlides } from './photo-review.js'

export class BackupTooLargeError extends Error {}

export async function exportData(state, { includePhotos = true } = {}) {
  const photoIds = includePhotos
    ? keptPreviewIds(state.checkins.filter((c) => c.hasPreviews !== false && !c.previews))
    : []
  const previews = await loadPreviews(photoIds)
  // A teen's first-workout photo travels inline, like check-in previews.
  const moment = state.settings?.training?.firstWorkoutPhoto
  const momentImage = includePhotos && moment?.id ? await loadWorkoutPhoto(moment.id).catch(() => null) : null
  const raw = JSON.stringify({
    ...state,
    ...(momentImage
      ? {
          settings: {
            ...state.settings,
            training: { ...state.settings.training, firstWorkoutPhoto: { ...moment, image: momentImage } },
          },
        }
      : {}),
    checkins: state.checkins.map(({ previews: inline, ...checkin }) => {
      const images = includePhotos && (inline || previews[checkin.id])
      return images ? { ...checkin, hasPreviews: true, previews: images } : { ...checkin, hasPreviews: false }
    }),
  })
  const blob = new Blob([raw], { type: 'application/json' })
  if (blob.size > MAX_SNAPSHOT) throw new BackupTooLargeError('This backup is too large to restore on a device.')
  if (isNativeApp()) {
    await nativeRequest('backup.export', { raw }, 300_000)
    return
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  // Named by the local date, so an evening export isn't labelled tomorrow.
  a.download = `tally-backup-${todayKey()}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export async function exportWithPhotoFallback(state, toast) {
  try {
    await exportData(state)
  } catch (error) {
    if (!(error instanceof BackupTooLargeError)) {
      toast(error.message || 'Export failed', 'error')
      return
    }
    toast('The backup is too large. Your photos are still on this device.', 'error', {
      label: 'Export without photos',
      onClick: () => exportData(state, { includePhotos: false }).catch((failure) =>
        toast(failure.message || 'Export failed', 'error'),
      ),
    })
  }
}

export async function pickNativeBackup() {
  const raw = await nativeRequest('backup.pick', {}, 300_000)
  return raw === null ? null : validateBackup(validateSnapshot(raw))
}

const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const listOf = (value, check) => value === undefined || (Array.isArray(value) && value.every(check))
const text = (value) => typeof value === 'string'
const optionalText = (value) => value == null || text(value)
const id = (value) => text(value) && value.length > 0
const dated = (value) => {
  if (!text(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T12:00:00Z`)
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value
}
const distinct = (rows, check) => listOf(rows, check) && (!rows || rows.length === new Set(rows.map((r) => r.id)).size)
const readableEvidence = (e) => isRecord(e) && id(e.exId) && optionalText(e.name) && listOf(e.attempts, isRecord)
const readableSession = (w) =>
  isRecord(w) && id(w.id) && optionalText(w.name) &&
  Array.isArray(w.exercises) &&
  w.exercises.every((e) => readableEvidence(e) && Array.isArray(e.sets) && e.sets.every(isRecord)) &&
  listOf(w.attemptOnly, readableEvidence) &&
  listOf(w.priorAttempts, readableEvidence)
function readableActive(w) {
  if (!readableSession(w) || w.exercises.some((exercise) => !exercise.sets.length)) return false
  if (w.cursor == null) return true
  const { ex, set } = w.cursor
  return Number.isInteger(ex) && Number.isInteger(set) && Boolean(w.exercises[ex]?.sets[set])
}
const readableWorkout = (w) =>
  readableSession(w) && dated(w.date) && optionalText(w.note) &&
  listOf(w.unfinished, isRecord) &&
  listOf(w.records, (r) => isRecord(r) && optionalText(r.name) && optionalText(r.label))

/**
 * The snapshot check only looks at the top level. A restore replaces everything
 * on the device, so every record the screens read must have its expected shape;
 * otherwise nothing is replaced.
 */
const readableRoutine = (r) => isRecord(r) && id(r.id) && text(r.name) && Array.isArray(r.items) &&
  r.items.every((item) => isRecord(item) && id(item.exId))
const readableMoment = (m) =>
  m == null || (isRecord(m) && text(m.id) && /^[\w-]{1,100}$/.test(m.id) && dated(m.date) && (m.image == null || validMoment(m.image)))
const readableCheckin = (c) => isRecord(c) && id(c.id) && dated(c.date) &&
  (c.previews == null || (isRecord(c.previews) && /^[\w-]{1,100}$/.test(c.id) &&
    PHOTO_ANGLES.every((a) => text(c.previews[a]) && c.previews[a].startsWith('data:image/jpeg;base64,') && c.previews[a].length <= 1_000_000))) &&
  (c.review == null || (isRecord(c.review) && optionalText(c.review.summary) && listOf(c.review.limitations, text) &&
    listOf(c.review.observations, (o) => isRecord(o) && text(o.area) && optionalText(o.observation)) &&
    listOf(c.review.suggestedFocus, (f) => isRecord(f) && text(f.area))))
function validProfile(p) {
  if (p == null) return true
  if (!isRecord(p)) return false
  const names = ['sports', 'equipment', 'avoidMuscles', 'confirmedFocus', 'excludedExercises', 'onboardingBarriers', 'gymExtras', 'triedBefore']
  return names.every((key) => listOf(p[key], text)) &&
    ['homeDumbbells', 'gymDumbbells', 'homeKettlebells'].every((key) => listOf(p[key], Number.isFinite)) &&
    (p.homeBarbellMax == null || Number.isFinite(p.homeBarbellMax)) &&
    listOf(p.places, (place) => isRecord(place) && listOf(place.equipment, text) && listOf(place.dumbbells, Number.isFinite) &&
      listOf(place.kettlebells, Number.isFinite) && (place.barbellMax == null || Number.isFinite(place.barbellMax))) &&
    listOf(p.sportSchedule, (event) => isRecord(event) && listOf(event.skippedDates, dated)) &&
    listOf(p.lifeEvents, isRecord) &&
    readableMoment(p.firstWorkoutPhoto) &&
    (!p.onboardingDraft || (isRecord(p.onboardingDraft) && !p.onboardingDraft.profile?.onboardingDraft && validProfile(p.onboardingDraft.profile)))
}
export function validateBackup(data) {
  const readable =
    isRecord(data) &&
    distinct(data.workouts, readableWorkout) &&
    distinct(data.routines, readableRoutine) &&
    distinct(data.customExercises, (e) => isRecord(e) && id(e.id) && text(e.name) && listOf(e.cues, text)) &&
    distinct(data.checkins, readableCheckin) &&
    listOf(data.personalRecords, isRecord) &&
    (data.metrics === undefined || (isRecord(data.metrics) && Object.entries(data.metrics).every(([date, metric]) =>
      dated(date) && isRecord(metric) && (metric.weight == null || Number.isFinite(metric.weight))))) &&
    optionalText(data.settings?.name) &&
    (data.settings?.weightUnit == null || ['lb', 'kg'].includes(data.settings.weightUnit)) &&
    listOf(data.settings?.favoriteExercises, text) &&
    (data.settings?.exerciseNotes == null || (isRecord(data.settings.exerciseNotes) && Object.values(data.settings.exerciseNotes).every(text))) &&
    (data.readiness == null || (isRecord(data.readiness) && ['pain', 'sore', 'avoidToday'].every((key) => listOf(data.readiness[key], text)))) &&
    (data.activeWorkout == null || readableActive(data.activeWorkout)) &&
    validProfile(data.settings?.training) &&
    (data.settings?.workout == null || isRecord(data.settings.workout))
  if (!readable) throw new Error('This backup has records Tally can’t read. Nothing was changed.')
  try {
    const candidate = normalizeState(data)
    buildDailyPlan(candidate, { today: todayKey() })
    for (const checkin of candidate.checkins) photoReviewSlides(checkin.review)
  } catch {
    throw new Error('This backup has training settings Tally can’t read. Nothing was changed.')
  }
  return data
}

/** Copy restored previews before replacing training. Imported copies get their own preview keys. */
export async function prepareBackupRestore(data, currentCheckins, currentMomentId) {
  const state = normalizeState(data)
  const currentIds = new Set(currentCheckins.map((c) => c.id))
  const retained = new Set(keptPreviewIds(state.checkins.filter((c) => c.previews || c.hasPreviews !== false)))
  const rekeyed = new Map()
  const previews = {}
  const moment = state.settings.training?.firstWorkoutPhoto
  let momentId
  try {
    for (const checkin of state.checkins) {
      if (!checkin.previews || !retained.has(checkin.id)) continue
      const id = currentIds.has(checkin.id) ? uid() : checkin.id
      if (id !== checkin.id) rekeyed.set(checkin.id, id)
      await savePreviews(id, checkin.previews)
      previews[id] = checkin.previews
    }
    if (moment?.image) {
      momentId = moment.id === currentMomentId || currentIds.has(moment.id) || previews[moment.id] ? uid() : moment.id
      await saveWorkoutPhoto(momentId, moment.image)
    }
  } catch (error) {
    await deletePreviews([...Object.keys(previews), ...(momentId ? [momentId] : [])]).catch(() => {})
    throw error
  }
  const recast = (profile) => {
    if (!profile) return profile
    const next = { ...profile }
    if (profile.firstWorkoutPhoto?.image) {
      const { image: _image, ...photo } = profile.firstWorkoutPhoto
      next.firstWorkoutPhoto = { ...photo, id: momentId || photo.id }
    }
    for (const key of ['focusCheckinId', 'baselinePhotoId']) {
      if (rekeyed.has(profile[key])) next[key] = rekeyed.get(profile[key])
    }
    // The time capsule points at its sealed check-in too.
    if (rekeyed.has(profile.photoCapsule?.checkinId))
      next.photoCapsule = { ...profile.photoCapsule, checkinId: rekeyed.get(profile.photoCapsule.checkinId) }
    if (profile.onboardingDraft?.profile)
      next.onboardingDraft = { ...profile.onboardingDraft, profile: recast(profile.onboardingDraft.profile) }
    return next
  }
  return {
    previews,
    stagedPhotoIds: [...Object.keys(previews), ...(momentId ? [momentId] : [])],
    state: {
      ...state,
      settings: { ...state.settings, training: recast(state.settings.training) },
      checkins: state.checkins.map(({ previews: images, ...checkin }) => {
        if (!retained.has(checkin.id)) return { ...checkin, hasPreviews: false }
        return images ? { ...checkin, id: rekeyed.get(checkin.id) || checkin.id, hasPreviews: true } : checkin
      }),
    },
  }
}

// Read & validate an imported JSON file. Resolves with the parsed state.
export function importData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = validateBackup(validateSnapshot(String(reader.result)))
        resolve(data)
      } catch (err) {
        reject(err)
      }
    }
    reader.onerror = () => reject(new Error('Could not read file'))
    reader.readAsText(file)
  })
}
