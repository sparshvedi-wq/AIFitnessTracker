import { useEffect, useState } from 'react'
// `floor` keeps planning from running behind something that already happened,
// such as a workout saved seconds ago (the clock only refreshes each minute).
export const lastRecordedAt = (workouts = []) =>
  workouts.reduce((latest, w) => (w.sample ? latest : Math.max(latest, w.endedAt || 0)), 0)

// One clock for every screen that plans, refreshed each minute and whenever
// the app comes back into view. Screens that open within the same minute
// then plan for the same moment, so they can share the work. It is never
// more than a minute behind, as each screen's own clock was.
const TICK = 60000
let shared = Date.now()
const screens = new Set()
let timer = null
const current = () => (Date.now() - shared >= TICK ? (shared = Date.now()) : shared)
function refresh() {
  shared = Date.now()
  for (const set of screens) set(shared)
}

export default function usePlanningTime(floor = 0) {
  const [now, setNow] = useState(current)
  useEffect(() => {
    screens.add(setNow)
    if (screens.size === 1) {
      timer = setInterval(refresh, TICK)
      document.addEventListener('visibilitychange', refresh)
    }
    // The clock may have moved on between drawing and now.
    setNow(current())
    return () => {
      screens.delete(setNow)
      if (!screens.size) {
        clearInterval(timer)
        document.removeEventListener('visibilitychange', refresh)
      }
    }
  }, [])
  return Math.max(now, Number.isFinite(floor) ? floor : 0)
}
