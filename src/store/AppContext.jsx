import { useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { ERASE_KEY } from '../lib/storage.js'
import { STORAGE_KEY, loadState, saveState, defaultState } from '../lib/storage.js'
import { uid } from '../lib/id.js'
import { todayKey } from '../lib/date.js'
import { makeSampleWeights, makeSampleWorkouts } from '../lib/sample.js'
import { AppContext } from './context.js'
import { resetForTesting } from '../lib/testing.js'
import { convertStateUnits } from '../lib/units.js'
import { saveTrainingEvent } from '../lib/training-events.js'
import { rebuildRecords } from '../lib/workout-history.js'
import { deletePreviews, keptPreviewIds, openPreviews, savePreviews } from '../lib/photo-store.js'
import { withLearningEvent } from '../lib/engine/learning.js'
import { validPersonalRecord } from '../lib/personal-records.js'
import { prepareBackupRestore } from '../lib/backup.js'

function reducer(state, action) {
  switch (action.type) {
    case 'SAVE_PERSONAL_RECORDS':
      return {
        ...state,
        personalRecords: [...(state.personalRecords || []), ...action.records.filter(validPersonalRecord)],
      }
    case 'DELETE_PERSONAL_RECORD':
      return { ...state, personalRecords: (state.personalRecords || []).filter((r) => r.id !== action.id) }
    case 'SET_METRIC': {
      const prev = state.metrics[action.date] || { weight: null }
      return {
        ...state,
        metrics: { ...state.metrics, [action.date]: { ...prev, ...action.patch } },
      }
    }

    case 'UPDATE_SETTINGS': {
      state = convertStateUnits(state, action.patch.weightUnit)
      return { ...state, settings: { ...state.settings, ...action.patch } }
    }

    case 'SAVE_ROUTINE': {
      const exists = state.routines.some((r) => r.id === action.routine.id)
      return {
        ...state,
        routines: exists
          ? state.routines.map((r) => (r.id === action.routine.id ? action.routine : r))
          : [...state.routines, action.routine],
      }
    }

    case 'DELETE_ROUTINE':
      return { ...state, routines: state.routines.filter((r) => r.id !== action.id) }

    case 'SAVE_EXERCISE':
      return { ...state, customExercises: [...state.customExercises, action.exercise] }

    case 'SET_ACTIVE_WORKOUT': // start, advance or discard (session: null)
      return { ...state, activeWorkout: action.session }

    case 'SET_READINESS':
      return { ...state, readiness: action.readiness }

    // Explicit exercise feedback, retries, resets and dismissed questions.
    case 'LEARNING_EVENT':
      return { ...state, learning: withLearningEvent(state.learning, action.event) }
    case 'SAVE_TRAINING_EVENT':
      return {
        ...state,
        settings: { ...state.settings, training: saveTrainingEvent(state.settings.training, action.event) },
      }

    case 'SAVE_CHECKIN': {
      // Images are stored separately (lib/photo-store.js); only the most recent keep them.
      const checkins = [...state.checkins.filter((c) => c.id !== action.checkin.id), action.checkin]
      const kept = new Set(keptPreviewIds(checkins))
      return {
        ...state,
        checkins: checkins.map((c) => (kept.has(c.id) ? c : { ...c, hasPreviews: false })),
      }
    }

    case 'DELETE_CHECKIN': {
      const checkins = state.checkins.filter((c) => c.id !== action.id)
      const training = { ...state.settings.training }
      if (training.focusCheckinId === action.id)
        Object.assign(training, {
          confirmedFocus: [],
          focusCheckinId: null,
          weakerSide: '',
          sideTestConfirmed: false,
        })
      if (training.baselinePhotoId === action.id)
        training.baselinePhotoId =
          checkins.filter((c) => !c.synthetic && !c.sample).sort((a, b) => a.createdAt - b.createdAt)[0]
            ?.id || null
      return { ...state, checkins, settings: { ...state.settings, training } }
    }

    case 'FINISH_WORKOUT':
      return {
        ...state,
        activeWorkout: null,
        workouts: rebuildRecords(
          [...state.workouts.filter((w) => w.id !== action.workout.id), action.workout],
          state.workouts,
        ),
        settings:
          action.workout.kind === 'sport'
            ? {
                ...state.settings,
                training: {
                  ...state.settings.training,
                  lastSport: action.workout.sport,
                  lastSportMinutes: action.workout.requestedMinutes || 10,
                },
              }
            : state.settings,
      }

    case 'DELETE_WORKOUT':
      return {
        ...state,
        workouts: rebuildRecords(
          state.workouts.filter((w) => w.id !== action.id),
          state.workouts,
        ),
      }

    case 'UPDATE_WORKOUT':
      return {
        ...state,
        workouts: rebuildRecords(
          state.workouts.map((w) => (w.id === action.workout.id ? action.workout : w)),
          state.workouts,
        ),
      }

    case 'RESTORE_WORKOUT':
      return {
        ...state,
        workouts: rebuildRecords(
          [...state.workouts.filter((w) => w.id !== action.workout.id), action.workout],
          state.workouts,
        ),
      }

    // Load or remove the preview history from lib/sample.js
    case 'SET_SAMPLE': {
      if (action.on) {
        const weights = makeSampleWeights()
        const metrics = { ...state.metrics }
        for (const [date, weight] of Object.entries(weights)) {
          if (metrics[date]?.weight == null)
            metrics[date] = { ...(metrics[date] || {}), weight, sampleWeight: true }
        }
        return {
          ...state,
          sample: true,
          metrics,
          workouts: [...state.workouts.filter((w) => !w.sample), ...makeSampleWorkouts()].sort(
            (a, b) => a.startedAt - b.startedAt,
          ),
        }
      }
      const metrics = {}
      for (const [date, m] of Object.entries(state.metrics)) {
        metrics[date] = m.sampleWeight ? { ...m, weight: null, sampleWeight: false } : m
      }
      return { ...state, sample: false, metrics, workouts: state.workouts.filter((w) => !w.sample) }
    }

    case 'SYNC_SAVED_STATE':
      return state === action.expected ? action.state : state

    case 'IMPORT_STATE':
      return action.state

    case 'RESET':
      return defaultState()

    case 'RESET_TESTING':
      return resetForTesting(state, action.stage)

    default:
      return state
  }
}

export function AppProvider({ children, initialState, initialPreviews = {} }) {
  const [state, dispatch] = useReducer(reducer, initialState, (saved) => saved || loadState())
  // Toast actions can outlive the player that created them (for example after
  // saving). Read the live session rather than a stale, unmounted component.
  const activeWorkoutRef = useRef(state.activeWorkout)
  activeWorkoutRef.current = state.activeWorkout
  const getActiveWorkout = useCallback(() => activeWorkoutRef.current, [])
  const [photoPreviews, setPhotoPreviews] = useState(initialPreviews)
  const [committedCheckins, setCommittedCheckins] = useState(null)
  const [retryCleanup, setRetryCleanup] = useState(0)
  const pendingRestore = useRef(null)
  const restoreBackup = useCallback(
    async (data) => {
      const restored = await prepareBackupRestore(data, state.checkins)
      setPhotoPreviews((all) => ({ ...all, ...restored.previews }))
      return new Promise((resolve, reject) => {
        pendingRestore.current = { state: restored.state, resolve, reject }
        dispatch({ type: 'IMPORT_STATE', state: restored.state })
      })
    },
    [state.checkins],
  )

  // Store the images first, then record the check-in, so a saved check-in never
  // points at images that failed to save.
  const saveCheckin = useCallback(async (checkin) => {
    const { previews, ...record } = checkin
    if (previews) await savePreviews(record.id, previews)
    dispatch({ type: 'SAVE_CHECKIN', checkin: { ...record, hasPreviews: Boolean(previews) } })
    if (previews) setPhotoPreviews((all) => ({ ...all, [record.id]: previews }))
  }, [])

  // A check-in removed from the UI can still be in the last successful save.
  useEffect(() => {
    if (!committedCheckins) return
    const retained = (rows) => keptPreviewIds(rows.filter((c) => c.hasPreviews !== false))
    const kept = new Set([...retained(state.checkins), ...retained(committedCheckins)])
    const stale = Object.keys(photoPreviews).filter((id) => !kept.has(id))
    if (!stale.length) return
    let retry
    let current = true
    deletePreviews(stale)
      .then(() => {
        if (!current) return
        const removed = new Set(stale)
        setPhotoPreviews((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !removed.has(id))))
      })
      .catch((error) => {
        console.error('Could not remove check-in photos:', error)
        if (current) retry = setTimeout(() => setRetryCleanup((attempt) => attempt + 1), 5000)
      })
    return () => {
      current = false
      clearTimeout(retry)
    }
  }, [committedCheckins, state.checkins, photoPreviews, retryCleanup])
  const [toasts, setToasts] = useState([])
  const [today, setToday] = useState(todayKey)
  const [storageError, setStorageError] = useState(false)
  const [saveAttempt, setSaveAttempt] = useState(0)
  const keepLocalNext = useRef(false)
  useEffect(() => {
    const refresh = (event) => {
      if (event.key === ERASE_KEY) {
        sessionStorage.removeItem('tally:conflicting-edit')
        window.location.reload()
      }
      if (event.key === STORAGE_KEY) setSaveAttempt((n) => n + 1)
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  const retrySave = useCallback(() => setSaveAttempt((n) => n + 1), [])
  const keepLocalEdits = useCallback(() => {
    keepLocalNext.current = true
    retrySave()
  }, [retrySave])

  useEffect(() => {
    const updateDay = () => setToday(todayKey())
    const interval = setInterval(updateDay, 60_000)
    document.addEventListener('visibilitychange', updateDay)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', updateDay)
    }
  }, [])

  // During a workout every logged set is a state change, and each save writes
  // the whole history: with a few years of logs that made taps lag. Taps a
  // moment apart share one save (never held more than 3 s), and leaving the
  // app or backgrounding it saves at once.
  const saveTimer = useRef(null)
  const saveNow = useRef(null)
  const pendingSince = useRef(0)
  useEffect(() => {
    const flush = () => {
      if (!saveTimer.current) return
      clearTimeout(saveTimer.current)
      saveTimer.current = null
      saveNow.current?.()
    }
    const onHidden = () => document.visibilityState === 'hidden' && flush()
    window.addEventListener('pagehide', flush)
    window.addEventListener('tally:background', flush)
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      flush()
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('tally:background', flush)
      document.removeEventListener('visibilitychange', onHidden)
    }
  }, [])

  useEffect(() => {
    let current = true
    const keepLocal = keepLocalNext.current
    keepLocalNext.current = false
    const restore = pendingRestore.current?.state === state ? pendingRestore.current : null
    const run = () => {
      saveTimer.current = null
      saveNow.current = null
      pendingSince.current = 0
      save()
    }
    if (state.activeWorkout && !restore && !keepLocal) {
      if (!pendingSince.current) pendingSince.current = Date.now()
      saveNow.current = run
      saveTimer.current = setTimeout(
        run,
        Math.max(0, Math.min(700, 3000 - (Date.now() - pendingSince.current))),
      )
    } else run()
    function save() {
      Promise.resolve(saveState(state, { keepLocal }))
        .then(async (merged) => {
          if (restore && pendingRestore.current === restore) {
            pendingRestore.current = null
            restore.resolve()
          }
          if (!current) return
          setStorageError(false)
          setCommittedCheckins((merged || state).checkins)
          if (merged) {
            if (JSON.stringify(merged.checkins) !== JSON.stringify(state.checkins)) {
              const opened = await openPreviews(merged)
              if (!current) return
              setPhotoPreviews((all) => ({ ...all, ...opened.previews }))
              dispatch({ type: 'SYNC_SAVED_STATE', expected: state, state: opened.state })
            } else dispatch({ type: 'SYNC_SAVED_STATE', expected: state, state: merged })
          }
        })
        .catch((error) => {
          if (restore && pendingRestore.current === restore) {
            pendingRestore.current = null
            restore.reject(error)
          }
          if (current) setStorageError(error.message || 'Changes aren’t saved yet.')
        })
    }
    return () => {
      current = false
      // A newer state replaces a save still waiting; the newer one is saved instead.
      if (saveTimer.current) {
        clearTimeout(saveTimer.current)
        saveTimer.current = null
      }
    }
  }, [state, saveAttempt])

  const toastTimers = useRef(new Map())
  useEffect(() => {
    const timers = toastTimers.current
    return () => timers.forEach(clearTimeout)
  }, [])

  const dismissToast = useCallback((id) => {
    clearTimeout(toastTimers.current.get(id))
    toastTimers.current.delete(id)
    setToasts((t) => t.filter((x) => x.id !== id))
  }, [])

  // At most two messages at once; a newer one replaces the oldest.
  const toast = useCallback(
    (message, kind = 'success', action = null) => {
      const id = uid()
      setToasts((t) => [...t.slice(-1), { id, message, kind, action }])
      toastTimers.current.set(
        id,
        setTimeout(() => dismissToast(id), action ? 8000 : 4000),
      )
    },
    [dismissToast],
  )

  // Date-dependent recommendations refresh across midnight, even without a new log.
  const value = useMemo(
    () => ({
      state,
      dispatch,
      getActiveWorkout,
      toast,
      toasts,
      dismissToast,
      today,
      storageError,
      retrySave,
      keepLocalEdits,
      photoPreviews,
      saveCheckin,
      restoreBackup,
    }),
    [
      state,
      toast,
      toasts,
      dismissToast,
      today,
      storageError,
      retrySave,
      keepLocalEdits,
      photoPreviews,
      saveCheckin,
      restoreBackup,
      getActiveWorkout,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
