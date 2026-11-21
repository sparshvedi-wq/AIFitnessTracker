// Home's top: the running tally with its latest win, and this week at a glance.
// Everything here is counted from real saved sessions; samples and future dates never count.
import { useEffect, useState } from 'react'
import { weekOverview } from '../lib/week.js'
import { fromKey, shortLabel } from '../lib/date.js'
import { latestWin, tallySessions } from '../lib/milestones.js'
import { feel } from '../lib/coach.js'
import Icon from './Icon.jsx'

const DAY = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export function WeekStrip({ state, today }) {
  const week = weekOverview(state, today)
  // A day is marked only for work that earns a tally mark (not warm-up-only logs).
  const days = week.days.map((d) => ({ ...d, done: tallySessions(d.workouts, today).length > 0 }))
  const trained = days.filter((d) => d.done).length
  return (
    <div
      className="week-dots"
      role="img"
      aria-label={`This week: trained on ${trained} ${trained === 1 ? 'day' : 'days'} so far`}
    >
      {days.map((d) => {
        const future = d.date > today
        return (
          <span key={d.date} className="week-dot-col">
            <span className={`week-dot-day ${d.today ? 'is-today' : future ? 'is-future' : ''}`}>
              {d.today ? 'Today' : DAY[(fromKey(d.date).getDay() + 6) % 7]}
            </span>
            <span
              className={`week-dot ${d.done ? 'is-done' : ''} ${d.today ? 'is-today' : ''} ${future ? 'is-future' : ''}`}
            >
              {d.done ? (
                <svg width="12" height="18" viewBox="0 0 12 18" aria-hidden="true">
                  <path d="M6 3v12" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                </svg>
              ) : d.today ? (
                <span className="text-[15px] font-bold">{d.number}</span>
              ) : null}
            </span>
            {d.events.length > 0 && <span className="week-dot-event" aria-hidden="true" />}
          </span>
        )
      })}
    </div>
  )
}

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
export function useNewMarks(total, prefs) {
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

// One tally group: four strokes and the strike that closes it. `n` strokes are
// drawn (1–5); the newest `fresh` of them draw themselves in.
function TallyGroup({ n, firstIndex, firstFresh }) {
  const width = n < 5 ? n * 6.5 + 6 : 32
  return (
    <svg viewBox={`-3 0 ${width} 36`} width={(width / 36) * 48} height="48" className="tally-row-group">
      {Array.from({ length: n }, (_, slot) => {
        const i = firstIndex + slot
        const isFresh = i >= firstFresh
        return (
          <path
            key={`${slot}-${isFresh ? 'fresh' : 'set'}`}
            d={slot === 4 ? 'M-1 30L26 5' : `M${3 + slot * 6.5} 3V33`}
            pathLength="1"
            className={isFresh ? 'tally-stroke is-fresh' : 'tally-stroke'}
            style={isFresh ? { animationDelay: `${(i - firstFresh) * 140 + 220}ms` } : undefined}
          />
        )
      })}
    </svg>
  )
}

// The latest marks in a row. The number above carries the full count, so only
// the most recent groups are drawn.
function TallyRow({ count, fresh = 0, groups: most = 4 }) {
  const groups = Math.ceil(count / 5)
  const from = Math.max(0, groups - most)
  const firstFresh = count - Math.min(fresh, count)
  return (
    <span className="tally-row" aria-hidden="true">
      {Array.from({ length: groups - from }, (_, k) => {
        const group = from + k
        return (
          <TallyGroup
            key={group}
            n={Math.min(5, count - group * 5)}
            firstIndex={group * 5}
            firstFresh={firstFresh}
          />
        )
      })}
    </span>
  )
}

// The wins worth a line; a plain "session logged" is already the new mark.
const HERO_WIN = {
  best: (w) => `New best${w.detail ? `: ${w.detail}` : ''}`,
  milestone: (w) => w.title,
  back: () => 'Back after a break',
  week: (w) => w.title,
}

/**
 * Home's hero: how many sessions, written as a tally. Day one shows the empty
 * group waiting for its first mark; after a break it welcomes you back without
 * a word about what was missed; a closed group of five gets its moment.
 */
export function TallyHero({ workouts, today, fresh = 0, comeback = false }) {
  const sessions = tallySessions(workouts, today)
  const total = sessions.length
  if (!total)
    return (
      <section className="tally-hero" aria-label="Your tally">
        <svg width="78" height="58" viewBox="-3 0 32 36" className="tally-hero-ghost" aria-hidden="true">
          <path d="M9.5 3V33M16 3V33M22.5 3V33M-1 30L26 5" className="tally-stroke is-ghost" />
          <path d="M3 3V33" className="tally-stroke is-waiting" />
        </svg>
        <h2 className="tally-hero-title">
          Mark one
          <br />
          is today.
        </h2>
      </section>
    )
  const first = sessions.reduce((d, w) => (w.date < d ? w.date : d), sessions[0].date)
  const win = latestWin(workouts, today)
  const line = HERO_WIN[win.kind]?.(win)
  const closed = fresh > 0 && total % 5 === 0
  return (
    <section
      className={`tally-hero ${closed ? 'is-closed' : ''}`}
      aria-label={`Your tally: ${total} ${total === 1 ? 'session' : 'sessions'}`}
    >
      {comeback && <h2 className="tally-hero-title">Welcome back.</h2>}
      <p className="tally-hero-count">
        <span className="num">{total}</span>
        <span>
          {total === 1 ? 'session' : 'sessions'}
          <br />
          since {shortLabel(first)}
        </span>
      </p>
      <TallyRow count={total} fresh={fresh} />
      {comeback ? (
        <p className="tally-hero-line">Every mark still counts. Nothing to make up.</p>
      ) : (
        line && (
          <p className="tally-hero-line is-win">
            <Icon name={WIN_ICON[win.kind]} size={17} />
            {line}
          </p>
        )
      )}
    </section>
  )
}

// One plain icon per kind of win; the words beside it say what happened.
const WIN_ICON = {
  next: 'target',
  first: 'star',
  milestone: 'trophy',
  best: 'trend',
  back: 'repeat',
  week: 'barChart',
  mark: 'check',
}
