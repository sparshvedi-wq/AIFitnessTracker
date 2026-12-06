// This week as seven marks: one for each day, filled in when they trained.
import { weekOverview } from '../../lib/week.js'
import { fromKey } from '../../lib/date.js'
import { tallySessions } from '../../lib/milestones.js'

const DAY = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export default function WeekMarks({ state, today, fresh = 0 }) {
  const days = weekOverview(state, today).days.map((d) => ({
    ...d,
    // Only work that earns a tally mark counts (not a warm-up on its own).
    done: tallySessions(d.workouts, today).length > 0,
  }))
  const trained = days.filter((d) => d.done).length
  return (
    <div
      className="week-marks"
      role="img"
      aria-label={`This week: trained on ${trained} ${trained === 1 ? 'day' : 'days'}`}
    >
      {days.map((d) => (
        <span key={d.date} className={`${d.done ? 'is-done' : ''} ${d.today ? 'is-today' : ''}`}>
          <i className={fresh > 0 && d.today && d.done ? 'is-fresh' : ''} />
          {DAY[(fromKey(d.date).getDay() + 6) % 7]}
          {d.events.length > 0 && <b />}
        </span>
      ))}
    </div>
  )
}
