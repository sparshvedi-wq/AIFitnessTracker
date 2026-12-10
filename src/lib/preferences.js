import { addDays, todayKey } from './date.js'
import { resolvePlace } from './places.js'
import { allMeta, metaOf } from './catalog/index.js'
import { loadLimits } from './strength/loads.js'

export const DEFAULT_DISPLAY = { metricLight: false, largeText: false, reducedMotion: false }
// Exercises logged with a dumbbell's weight (per hand, or the one held), so
// suggested loads must match the dumbbell sizes a place actually has.
export const DUMBBELL_MOVES = allMeta()
  .filter((m) => ['hand', 'one'].includes(m.load) && m.equipment.flat().includes('db'))
  .map((m) => m.id)
// Common sizes to pick from. Anything else can be typed.
export const DUMBBELL_SIZES = {
  lb: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50],
  kg: [2, 4, 6, 8, 10, 12, 14, 16, 20, 24],
}
export const KETTLEBELL_SIZES = {
  lb: [10, 15, 20, 25, 30, 35, 40, 45, 50],
  kg: [4, 6, 8, 12, 16, 20, 24, 28, 32],
}
export const BARBELL_MAX = { lb: [95, 135, 185, 225, 275, 315], kg: [40, 60, 80, 100, 120, 140] }
export function displayOf(state) {
  return { ...DEFAULT_DISPLAY, ...state.settings?.display }
}
export function hasTrainingTarget(settings) {
  return settings.workout?.goalMode === 'target'
}
const cleanSizes = (values) =>
  [...new Set((values || []).filter((v) => Number.isFinite(v) && v > 0 && v <= 2000))].sort((a, b) => a - b)
/**
 * Everything that can be loaded at a place. A list is the exact sizes there
 * (empty: any size); null means that kit isn't there at all.
 */
export function loadsAt(profile, location) {
  const place = resolvePlace(profile, location)
  const listed = place.type === 'equipment'
  const has = (kit) => !listed || place.equipment.includes(kit)
  return {
    dumbbells: has('Dumbbells') ? cleanSizes(place.dumbbells) : null,
    kettlebells: has('Kettlebell') ? cleanSizes(listed ? place.kettlebells : []) : null,
    barbellMax: listed && has('Barbell & rack') && place.barbellMax > 0 ? place.barbellMax : null,
  }
}
/** The exact weights at a place: its dumbbells, or what one exercise can use. */
export function availableLoads(profile, location, exId = null) {
  if (exId) return loadLimits(loadsAt(profile, location), metaOf(exId)).sizes
  return cleanSizes(resolvePlace(profile, location).dumbbells)
}
export function parseLoads(text) {
  if (!text.trim()) return []
  // Commas separate weights, except a decimal comma: "12,5" is 12.5 (a phone's
  // decimal keypad in many regions only has a comma), while "5,10" and
  // "2,5,7" are lists.
  const tokens = text
    .split(/[;\n]+|,\s+|\s+,/)
    .flatMap((part) => (/^\d+,\d$/.test(part.trim()) ? [part.trim().replace(',', '.')] : part.split(',')))
    .map((v) => Number(v.trim()))
  if (tokens.some((v) => !Number.isFinite(v) || v <= 0 || v > 2000))
    throw new Error('Enter positive weights separated by commas, such as 5, 10, 15.')
  return [...new Set(tokens)].sort((a, b) => a - b).slice(0, 100)
}
export function fitAvailableLoad(weight, loads) {
  if (!loads.length || weight == null || weight <= 0) return weight
  return [...loads].reverse().find((v) => v <= weight + 0.0001) ?? null
}
// Training rhythm always uses any seven days: there are no assigned weeks or
// make-up days. (`settings` is kept for callers; the window no longer varies.)
export function trainingDays(workouts, _settings, today = todayKey()) {
  const start = addDays(today, -6)
  const days = new Set(
    workouts
      .filter(
        (w) =>
          !w.sample &&
          !['sport', 'recovery', 'pump'].includes(w.kind) &&
          w.exercises?.some((e) =>
            e.sets?.some((s) => s.kind !== 'warmup' && (!s.status || s.status === 'done')),
          ) &&
          w.date >= start &&
          w.date <= today,
      )
      .map((w) => w.date),
  )
  return { count: days.size, start, rolling: true, label: 'last 7 days' }
}
export function breakDays(workouts, today) {
  const last = workouts
    .filter(
      (w) =>
        !w.sample &&
        !['sport', 'recovery', 'pump'].includes(w.kind) &&
        w.date <= today &&
        w.exercises?.some((e) =>
          e.sets?.some((s) => s.kind !== 'warmup' && (!s.status || s.status === 'done')),
        ),
    )
    .map((w) => w.date)
    .sort()
    .at(-1)
  if (!last) return 0
  return Math.max(
    0,
    Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(last + 'T12:00:00Z')) / 86400000),
  )
}
