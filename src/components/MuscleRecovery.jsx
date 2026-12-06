// How rested each muscle is, now or over the next two days.
import { useMemo, useState } from 'react'
import { areaRecovery } from '../lib/recovery-view.js'
import usePlanningTime, { lastRecordedAt } from './training/usePlanningTime.js'

const WHEN = ['Today', 'Tomorrow', '2 days']
const READY = 90
const ALMOST = 60

export default function MuscleRecovery({ state, today }) {
  const now = usePlanningTime(
    Math.min(Date.now(), lastRecordedAt(state.workouts.filter((w) => w.date <= today))),
  )
  const [day, setDay] = useState(0)
  const rows = useMemo(() => areaRecovery(state, today, now), [state, today, now])
  // Rows come most tired first, sore and avoided areas before the rest.
  const tired = rows.find((r) => r.avoid || r.sore || r.values[day] < ALMOST)
  const ready = rows.every((r) => r.values[day] >= READY)
  return (
    <section className="dash-box" aria-label="How rested your muscles are">
      <h2 className="big text-[28px] leading-[1.05]">
        {tired ? `Rest your ${tired.label.toLowerCase()}` : ready ? 'Rested and ready' : 'Almost ready'}
      </h2>
      {rows.length > 0 && (
        <>
          <div className="dash-seg" role="radiogroup" aria-label="When">
            {WHEN.map((label, i) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={day === i}
                onClick={() => setDay(i)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="mt-6 space-y-5">
            {rows.slice(0, 8).map((r) => (
              <div key={r.label} className="muscle-row">
                <span>{r.label}</span>
                {r.avoid || r.sore ? (
                  <em>{r.avoid ? 'Avoiding' : 'Sore'}</em>
                ) : (
                  <span
                    className="muscle-bar"
                    role="progressbar"
                    aria-label={r.label}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={r.values[day]}
                  >
                    <u style={{ width: `${r.values[day]}%` }} />
                  </span>
                )}
              </div>
            ))}
          </div>
          <p className="mt-6 text-[14px] text-muted">An estimate from your workouts.</p>
        </>
      )}
    </section>
  )
}
