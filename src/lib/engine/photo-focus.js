import { PHOTO_FOCUS } from './config.js'

export const PHOTO_AREAS = {
  arms: ['Biceps', 'Triceps'],
  shoulders: ['Shoulders'],
  chest: ['Chest'],
  back: ['Back'],
  legs: ['Legs'],
  glutes: ['Glutes'],
  core: ['Core'],
  overall: [],
}
/** Each area a photo review rates, and the plan area it feeds. */
export const PRIORITY_PHOTO_AREA = {
  shoulders: 'shoulders',
  chest: 'chest',
  upperBack: 'back',
  lowerBack: 'back',
  biceps: 'arms',
  triceps: 'arms',
  core: 'core',
  glutes: 'glutes',
  quads: 'legs',
  hamstrings: 'legs',
  calves: 'legs',
}
const LEVELS = { steady: 1, more: 2, most: 3 }
/** The highest level a review gave any of its areas that feed this plan area. */
export function photoAreaLevel(review, area) {
  const rated = review?.areaPriorities
  if (!rated || typeof rated !== 'object') return 0
  return Math.max(
    0,
    ...Object.entries(PRIORITY_PHOTO_AREA)
      .filter(([, to]) => to === area)
      .map(([from]) => LEVELS[rated[from]] || 0),
  )
}
// "more" leans in a little; "most" (or an observed, suggested focus) fully.
const MORE_SHARE = 0.4
const DAY = 86400000
function dayNumber(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null
  const ms = Date.parse(`${key}T00:00:00Z`)
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === key ? ms / DAY : null
}
const isReal = (c) => c && !c.sample && !c.synthetic && !c.review?.demo
const stamp = (c) => (Number.isFinite(c.createdAt) ? c.createdAt : 0)
const reviewed = (c) =>
  c.review?.status === 'ready' &&
  Array.isArray(c.review.observations) &&
  Array.isArray(c.review.suggestedFocus) &&
  !Object.values(c.review.views || {}).some((v) => v?.usable === false)
const observed = (c, area) =>
  c.review.suggestedFocus.some((f) => f?.area === area) &&
  c.review.observations.some(
    (o) =>
      o?.area === area &&
      Array.isArray(o.evidenceViews) &&
      o.evidenceViews.some((v) => ['front', 'side', 'back'].includes(v)),
  )
/** How strongly a review backs an approved area: 0, MORE_SHARE or 1. */
const share = (c, area) => {
  if (!reviewed(c)) return 0
  const level = photoAreaLevel(c.review, area)
  if (observed(c, area) || level >= 3) return 1
  return level === 2 ? MORE_SHARE : 0
}
const supports = (c, area) => share(c, area) > 0

// Only previously approved areas can influence a plan. A newer review can
// retire an old priority; it cannot silently introduce a new one. Same-day
// repeats don't add evidence, and matching priorities never establish a
// smaller/weaker side. No appearance signal changes load or side-specific reps.
export function photoFocusEvidence(checkins, profile, today) {
  if (!profile || profile.ageGroup !== '18+' || !Array.isArray(checkins) || !profile.focusCheckinId) return []
  const nowDay = dayNumber(today)
  if (nowDay === null) return []
  const anchor = checkins.find((c) => isReal(c) && c.id === profile.focusCheckinId)
  const anchorDay = dayNumber(anchor?.date)
  if (anchorDay === null || anchorDay > nowDay) return []
  const approved = Array.isArray(profile.confirmedFocus)
    ? [...new Set(profile.confirmedFocus)].filter(
        (a) => Array.isArray(PHOTO_AREAS[a]) && PHOTO_AREAS[a].length,
      )
    : []
  if (!approved.length) return []
  const rows = checkins
    .filter((c) => isReal(c) && (reviewed(c) || (c === anchor && !c.review)))
    .map((c) => ({ c, day: dayNumber(c.date) }))
    .filter(({ day }) => day !== null && day <= nowDay && nowDay - day < PHOTO_FOCUS.expiresDays)
    .sort((a, b) => b.day - a.day || stamp(b.c) - stamp(a.c) || String(b.c.id).localeCompare(String(a.c.id)))
  const days = new Set()
  const uniqueDays = rows.filter(({ day }) => !days.has(day) && days.add(day))
  const latest = uniqueDays[0]
  if (!latest || latest.day < anchorDay) return []
  const age = nowDay - latest.day
  const fade =
    age <= PHOTO_FOCUS.fullWeightDays
      ? 1
      : (PHOTO_FOCUS.expiresDays - age) / (PHOTO_FOCUS.expiresDays - PHOTO_FOCUS.fullWeightDays)
  return approved.flatMap((area) => {
    // Missing review data from an old, explicitly approved save gets only the
    // initial weight. A new review must actually support the selected area.
    if (!(latest.c === anchor && !anchor.review) && !supports(latest.c, area)) return []
    const strength = latest.c === anchor && !anchor.review ? 1 : share(latest.c, area)
    let followup = false
    for (const older of supports(latest.c, area) ? uniqueDays.slice(1) : []) {
      if (!supports(older.c, area)) break
      if (latest.day - older.day >= PHOTO_FOCUS.followupGapDays) {
        followup = true
        break
      }
    }
    return [
      {
        area,
        checkinId: latest.c.id,
        date: latest.c.date,
        followup,
        rankWeight: (followup ? PHOTO_FOCUS.followupRank : PHOTO_FOCUS.initialRank) * fade * strength,
        targetBoost: (followup ? PHOTO_FOCUS.followupTargetBoost : PHOTO_FOCUS.initialTargetBoost) * fade * strength,
      },
    ]
  })
}
