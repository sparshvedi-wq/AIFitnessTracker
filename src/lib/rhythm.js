import { DAYS_LONG, fromKey } from './date.js'

/** The weekdays someone trains on most, when there is a clear pattern. */
export function usualDays(dates) {
  // Training days, not sessions: two sessions on one day count once.
  dates = [...new Set(dates)]
  const counts = new Map()
  for (const d of dates) {
    const day = fromKey(d).getDay()
    counts.set(day, (counts.get(day) || 0) + 1)
  }
  const top = [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1] || a[0] - b[0])
  if (!top.length || dates.length < 4) return []
  const share = top.slice(0, 2).reduce((n, [, c]) => n + c, 0) / dates.length
  return share >= 0.6 ? top.slice(0, 2).map(([day]) => DAYS_LONG[day]) : []
}
