// The photo time capsule: an adult's starting photos, sealed for three months
// at the end of setup. It opens on its date, or earlier whenever they choose.
// The photos stay on the phone like any other check-in; sealing only hides them.
import { fromKey, toKey } from './date.js'

export const CAPSULE_MONTHS = 3

/** The day a capsule sealed today opens: the same date three months on. */
export function capsuleOpensOn(today) {
  const d = fromKey(today)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + CAPSULE_MONTHS)
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
  return toKey(d)
}

/** Whole days from one date key to another. */
export const daysBetween = (from, to) => Math.round((fromKey(to) - fromKey(from)) / 86400000)

/** A check-in that is a capsule still waiting for its date. */
export const isSealed = (checkin, today) =>
  Boolean(checkin?.capsule && !checkin.capsule.openedOn && today < checkin.capsule.opensOn)

/** The newest capsule, if they have one. */
export const capsuleOf = (checkins = []) =>
  checkins.filter((c) => c.capsule).sort((a, b) => b.createdAt - a.createdAt)[0] || null

/** "March 7" for a date key. */
export const capsuleDay = (key) =>
  fromKey(key).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
