import { convertStateUnits, convertWeight } from './units.js'
import { bestsIndex, findRecords, isAssisted, totals } from './workout.js'
import { metaOf } from './catalog/index.js'
import { MIN_REST } from './engine/config.js'

// Rest when an older record didn't save its own: what plans use for the role.
const restFor = (exId) => {
  const role = metaOf(exId)?.role
  return role === 'compound' ? 90 : Math.max(60, MIN_REST[role] ?? 60)
}
import { correctedOutcome } from './engine/ledger.js'
import { SET_LIMITS } from './set-entry.js'
import { readDecimal } from './decimal.js'

// A daily recommendation is ephemeral. Repeat the actual logged session instead.
export function routineFromWorkout(workout, unit = workout.unit) {
  return {
    id: `repeat-${workout.id}`,
    name: workout.name,
    // Repeating a logged workout or a starting point is an ordinary session.
    kind: ['manual', 'baseline'].includes(workout.kind) ? 'routine' : workout.kind,
    sport: workout.sport,
    focus: workout.focus,
    location: workout.location,
    placeName: workout.placeName,
    requestedMinutes: workout.requestedMinutes,
    // Working sets only: the warm-up is added again when the workout starts.
    items: workout.exercises
      .map((e) => ({ e, work: e.sets.filter((s) => s.kind !== 'warmup' && (!s.status || s.status === 'done')) }))
      .filter(({ work }) => work.length)
      .map(({ e, work }) => {
        const loads = work.map((s) => s.weight).filter((w) => Number.isFinite(w) && w >= 0)
        // The top working set: the heaviest load, or the least assistance.
        const load = !e.weighted || !loads.length ? null : isAssisted(e.exId) ? Math.min(...loads) : Math.max(...loads)
        const top = work.find((s) => s.weight === load) || work[0]
        return {
          exId: e.exId,
          sets: work.length,
          reps: top.targetReps ?? top.reps,
          sec: top.targetSec ?? top.sec,
          weight: load === null ? null : convertWeight(load, workout.unit || unit, unit),
          restSec: Number.isFinite(e.restSec) ? e.restSec : restFor(e.exId),
          ...(e.unilateral ? { unilateral: true } : {}),
        }
      }),
  }
}

export function correctWorkout(workout, { date, note, exercises }, today) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date > today ||
    Number.isNaN(Date.parse(`${date}T12:00:00`)) ||
    new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) !== date
  )
    throw new Error('Choose a valid date on or before today.')
  const cleaned = exercises.map((e) => ({
    ...e,
    sets: e.sets.map((s) => {
      const reps = Number(s.reps),
        sec = Number(s.sec),
        weight = s.weight == null || String(s.weight).trim() === '' ? NaN : readDecimal(s.weight)
      if (
        e.type === 'time'
          ? !Number.isFinite(sec) || sec <= 0 || sec > SET_LIMITS.sec
          : !Number.isInteger(reps) || reps <= 0 || reps > SET_LIMITS.reps
      )
        throw new Error('Enter a positive duration or whole number of reps for every set.')
      if (e.weighted && (!Number.isFinite(weight) || weight < 0 || weight > SET_LIMITS.weight || (weight === 0 && !isAssisted(e.exId))))
        throw new Error('Enter a valid weight for every weighted set.')
      return {
        ...s,
        reps: e.type === 'time' ? null : reps,
        sec: e.type === 'time' ? sec : null,
        weight: e.weighted ? weight : null,
      }
    }),
  }))
  const outcome = correctedOutcome(workout, cleaned)
  const unfinished = outcome.exercises.filter((e) => e.status !== 'complete' && e.planned > e.doneWork).map((e) => ({
    ...(workout.unfinished || []).find((u) => u.exId === e.exId),
    exId: e.exId,
    reason: e.reason || 'unknown',
  }))
  return {
    ...workout,
    date,
    note: note.trim(),
    exercises: cleaned,
    outcome,
    unfinished,
    totals: totals(cleaned),
    editedAt: Date.now(),
  }
}

/**
 * Switches weight units. Records are found again from the converted sets, so
 * their labels match the numbers instead of drifting a little on each switch.
 */
export function switchUnits(state, to) {
  const next = convertStateUnits(state, to)
  return next === state ? state : { ...next, workouts: rebuildRecords(next.workouts) }
}

export function rebuildRecords(workouts, previous = []) {
  const ordered = [...workouts].sort(
    (a, b) => a.date.localeCompare(b.date) || (a.startedAt || 0) - (b.startedAt || 0),
  )
  let prefix = 0
  while (prefix < ordered.length && ordered[prefix] === previous[prefix]) prefix++
  // Earlier workouts feed a running index of bests, so each record is found
  // without rereading the whole history before it.
  const index = bestsIndex()
  for (const w of ordered.slice(0, prefix)) index.add(w)
  const rebuilt = ordered.slice(prefix).map((w) => {
    const next = {
      ...w,
      records: w.sample
        ? w.records
        : findRecords(
            {
              ...w,
              exercises: w.exercises.map((e) => ({
                ...e,
                sets: e.sets.map((s) => ({ ...s, status: 'done' })),
              })),
            },
            null,
            index,
          ),
    }
    index.add(w)
    return next
  })
  return [...ordered.slice(0, prefix), ...rebuilt]
}
