import { BROWSER_CONFLICT, withSaveLock, mergeBrowserEdits } from './browser-save.js'
import { todayKey } from './date.js'
import { isNativeApp, nativeRequest, persistNativeState, readNativeState } from './native.js'
import { DEFAULT_PROFILE } from './planner.js'
import { DEFAULT_DISPLAY } from './preferences.js'
import { LEGACY_STORAGE_KEY, STORAGE_KEY, validateSnapshot } from '../../expo/src/protocol.js'
import { EXERCISES, ORIGINAL_IDS } from './exercises.js'
import { migrateExerciseIds, ID_MIGRATION_VERSION } from './catalog/migrations.js'
import { normalizeLearning } from './engine/learning.js'
import { clearPreviews } from './photo-store.js'
import { photoDraft } from './photo-draft.js'
import { validPersonalRecord } from './personal-records.js'

export { STORAGE_KEY }

// Fields left over from the app's calorie-tracker origins. Old saves and
// backups may still carry them; they are dropped when a save is opened.
const RETIRED_KEYS = ['entries', 'foods']
const RETIRED_SETTINGS = ['goals', 'useMacroPercent', 'macroPercent', 'waterGoal']

export function defaultState() {
  return {
    version: 2,
    // metrics: { [dateKey]: { weight, sampleWeight } }
    metrics: {},
    // routines: your saved workout plans (see lib/workout.js)
    routines: [],
    // customExercises: exercises you added yourself, same shape as lib/exercises.js
    customExercises: [],
    // workouts: finished guided sessions, oldest first
    workouts: [],
    personalRecords: [],
    checkins: [],
    // learning: explicit exercise feedback, question history and resets (engine/learning.js)
    learning: normalizeLearning(null),
    readiness: null,
    // activeWorkout: the session in progress, so a reload picks up where you left off
    activeWorkout: null,
    settings: {
      theme: 'system',
      milestones: {},
      training: { ...DEFAULT_PROFILE },
      display: { ...DEFAULT_DISPLAY },
      weightUnit: 'lb',
      // Shown in the Home greeting and on the You tab
      name: '',
      // Strength goal on the You tab
      liftGoal: null,
      workout: {
        weeklyGoal: 3,
        goalMode: 'flexible',
        countdown: 5, // get-ready seconds before the first set
        sound: true,
        // Spoken cues are an accessibility choice, never the default.
        voice: false,
        vibrate: true,
        cuesVersion: 2,
        keepAwake: true, // hold a screen wake lock while the player is open
        // 'simple': the app sets weights and reps (tap a number to change it);
        // 'advanced': +/− buttons on every set as well.
        weightControls: 'simple',
      },
    },
    createdAt: todayKey(),
    catalogVersion: ID_MIGRATION_VERSION,
  }
}

const CATALOG = {
  builtIn: new Map(EXERCISES.map((e) => [e.id, e.name])),
  original: new Set(ORIGINAL_IDS),
}

function readBrowserSave() {
  // Older versions saved under the legacy key. Explicit device erasure removes this fallback too.
  return localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY)
}

const CONFLICT_KEY = 'tally:conflicting-edit'
export const ERASE_KEY = 'tally:erased'
let eraseVersion = null
let browserBase = null
let browserRaw = null
let conflictingRaw = null
let lastWritten = null

function recoverBrowserEdits() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CONFLICT_KEY))
    if (!saved?.base || !saved.local) return null
    return {
      base: normalizeState(validateSnapshot(JSON.stringify(saved.base))),
      local: normalizeState(validateSnapshot(JSON.stringify(saved.local))),
    }
  } catch {
    return null
  }
}
export function loadState() {
  try {
    const raw = isNativeApp() ? readNativeState() : readBrowserSave()
    const state = raw ? normalizeState(validateSnapshot(raw)) : defaultState()
    if (!isNativeApp()) {
      eraseVersion = localStorage.getItem(ERASE_KEY)
      const recovery = recoverBrowserEdits()
      browserBase = recovery?.base || state
      browserRaw = recovery ? null : raw
      lastWritten = null
      conflictingRaw = null
      if (recovery) return recovery.local
    }
    return state
  } catch (err) {
    console.error('Failed to load saved training:', err)
    throw new Error('Your saved training could not be opened. The saved copy has not been replaced.')
  }
}

export const byDate = (a, b) =>
  String(a.date).localeCompare(String(b.date)) || (a.startedAt ?? 0) - (b.startedAt ?? 0)

// Fill in anything an older save or backup is missing.
// Saves from before cuesVersion 2 had spoken cues on by default. Turn them off
// once; after that the person's own choice is kept.
function migrateCues(saved) {
  const workout = { ...defaultState().settings.workout, ...(saved || {}) }
  return saved?.cuesVersion === 2 ? workout : { ...workout, voice: false, cuesVersion: 2 }
}

export function normalizeState(parsed) {
  const base = defaultState()
  const state = { ...base, ...parsed }
  for (const key of RETIRED_KEYS) delete state[key]
  const settings = { ...base.settings, ...(parsed.settings || {}) }
  for (const key of RETIRED_SETTINGS) delete settings[key]
  const normalized = {
    ...state,
    version: base.version,
    settings: {
      ...settings,
      workout: migrateCues(parsed.settings?.workout),
      training: {
        ...DEFAULT_PROFILE,
        ...(parsed.settings?.training?.sportSchedule?.length ? { eventMode: 'schedule' } : {}),
        ...(parsed.settings?.training || {}),
      },
      display: { ...DEFAULT_DISPLAY, ...(parsed.settings?.display || {}) },
    },
    metrics: parsed.metrics || {},
    routines: parsed.routines || [],
    customExercises: parsed.customExercises || [],
    // Restored backups are not guaranteed to be in order; every screen assumes oldest first.
    workouts: [...(parsed.workouts || [])].sort(byDate),
    personalRecords: Array.isArray(parsed.personalRecords)
      ? parsed.personalRecords.filter(validPersonalRecord)
      : [],
    checkins: parsed.checkins || [],
    activeWorkout: parsed.activeWorkout || null,
    learning: normalizeLearning(parsed.learning),
  }
  // Idempotent: a save that was already migrated comes back unchanged.
  return migrateExerciseIds(normalized, CATALOG).state
}

function clearWebPreferences() {
  for (const key of ['tally:assist-client', 'tally:seen-marks', 'tally:theme']) localStorage.removeItem(key)
  sessionStorage.removeItem(CONFLICT_KEY)
}

export async function eraseLocalState() {
  if (isNativeApp()) {
    if (window.location.protocol !== 'file:') await photoDraft('clear')
    await nativeRequest('storage.erase', {}, 60_000)
    try { clearWebPreferences() } catch { /* The file origin may disable browser storage. */ }
    return
  }
  if (typeof indexedDB !== 'undefined') {
    await photoDraft('clear')
    await clearPreviews()
  }
  await withSaveLock(() => {
    clearWebPreferences()
    localStorage.setItem(ERASE_KEY, String(Date.now()))
    localStorage.removeItem(LEGACY_STORAGE_KEY)
    localStorage.removeItem(STORAGE_KEY)
  })
}

export function saveState(state, { keepLocal = false, replace = false } = {}) {
  try {
    const raw = JSON.stringify(state)
    if (isNativeApp()) return persistNativeState(raw, { replace })
    return withSaveLock(() => {
      if (localStorage.getItem(ERASE_KEY) !== eraseVersion) throw new Error('Tally data was erased in another tab.')
      const disk = readBrowserSave()
      let merged = state
      if (!replace && disk && browserBase && (disk !== browserRaw || browserBase !== lastWritten)) {
        const remote = normalizeState(validateSnapshot(disk))
        try {
          merged = mergeBrowserEdits(browserBase, state, remote, { keepLocal: keepLocal && disk === conflictingRaw })
        } catch (error) {
          if (error.message === BROWSER_CONFLICT) {
            conflictingRaw = disk
            try { sessionStorage.setItem(CONFLICT_KEY, JSON.stringify({ base: browserBase, local: state })) } catch { /* Export remains available when storage is full. */ }
          }
          throw error
        }
      }
      const next = merged === state ? raw : JSON.stringify(merged)
      if (disk !== next) localStorage.setItem(STORAGE_KEY, next)
      try { sessionStorage.removeItem(CONFLICT_KEY) } catch { /* Training is already saved. */ }
      conflictingRaw = null
      browserRaw = next
      browserBase = state
      lastWritten = next === raw ? state : merged
      return next === raw ? null : normalizeState(merged)
    })
  } catch (err) {
    console.error('Failed to save state:', err)
    return Promise.reject(err)
  }
}
