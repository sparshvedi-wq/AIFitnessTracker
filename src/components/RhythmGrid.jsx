// Every week since the first session, a stroke for each training day: the
// habit as it really went, breaks included, with no streak to lose. Counted
// from the same sessions as the tally on Home.
import { addDays, shortLabel } from '../lib/date.js'
import { usualDays } from '../lib/rhythm.js'
import { tallySessions } from '../lib/milestones.js'
import { weekStart } from '../lib/workout.js'
import Icon from './Icon.jsx'

const WEEKS = 8
const HEAD = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export default function RhythmGrid({ workouts, today, goal = null }) {
  const sessions = tallySessions(workouts, today)
  if (!sessions.length) return null
  const dates = sessions.map((w) => w.date)
  const first = dates.reduce((a, b) => (b < a ? b : a))
  const thisWeek = weekStart(today)
  const weeks = []
  for (let w = weekStart(first); w <= thisWeek; w = addDays(w, 7)) weeks.push(w)
  const trained = new Set(dates)
  const days = usualDays(dates)
  return (
    <section className="rhythm" aria-labelledby="rhythm-title">
      <h2 id="rhythm-title" className="rhythm-title">
        Your rhythm
      </h2>
      {days.length > 0 && <p className="rhythm-line">Mostly {days.join(' and ')}s</p>}
      <div className="rhythm-grid">
        <div className="rhythm-row rhythm-head" aria-hidden="true">
          <span />
          {HEAD.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
          <span />
        </div>
        {weeks.slice(-WEEKS).map((start) => {
          const week = Array.from({ length: 7 }, (_, i) => addDays(start, i))
          const count = week.filter((d) => trained.has(d)).length
          const current = start === thisWeek
          const met = goal && count >= goal
          return (
            <div
              key={start}
              className="rhythm-row"
              role="img"
              aria-label={`Week of ${shortLabel(start)}: ${count} ${count === 1 ? 'day' : 'days'}${goal ? ` of ${goal}` : ''}`}
            >
              <span className="rhythm-label">{shortLabel(start)}</span>
              {week.map((d) => (
                <span
                  key={d}
                  className={`rhythm-day ${trained.has(d) ? 'is-done' : ''} ${d === today && !trained.has(d) ? 'is-today' : ''} ${d > today ? 'is-future' : ''}`}
                />
              ))}
              <span className={`rhythm-count ${met ? 'is-met' : ''}`}>
                {met ? <Icon name="check" size={15} strokeWidth={3} /> : goal && current ? `${count}/${goal}` : count}
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}
