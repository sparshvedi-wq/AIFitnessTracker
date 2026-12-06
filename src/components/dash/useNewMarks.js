import { useEffect, useState } from 'react'
import { feel } from '../../lib/coach.js'

const SEEN_KEY = 'tally:seen-marks'
const readSeen = () => {
  try {
    const raw = localStorage.getItem(SEEN_KEY)
    return raw === null ? null : Number(raw)
  } catch {
    return null
  }
}
const writeSeen = (n) => {
  try {
    localStorage.setItem(SEEN_KEY, String(n))
  } catch {
    // Without storage the new mark simply appears without the animation.
  }
}

/**
 * How many marks were added since Home last showed the tally. The animation
 * waits until no sheet covers Home, so it plays where it can be seen: after
 * the first-workout screen and the Saved sheet close, or on the next visit.
 */
export default function useNewMarks(total, prefs) {
  const [fresh, setFresh] = useState(0)
  useEffect(() => {
    const seen = readSeen()
    if (seen === null || !Number.isFinite(seen) || total <= seen) {
      // First run of this feature, or a deletion: just remember the count.
      writeSeen(total)
      return
    }
    let timer
    let cancelled = false
    const play = () => {
      if (cancelled) return
      if (document.hidden || document.querySelector('[aria-modal="true"]')) {
        timer = setTimeout(play, 250)
        return
      }
      writeSeen(total)
      setFresh(Math.min(total - seen, 5))
      timer = setTimeout(() => feel(prefs, total % 5 === 0 ? 'celebrate' : 'medium'), 560)
    }
    timer = setTimeout(play, 180)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
    // prefs only affect the haptic; a settings change must not replay the mark.
  }, [total]) // eslint-disable-line react-hooks/exhaustive-deps
  return fresh
}

