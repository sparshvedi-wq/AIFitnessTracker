import { useState } from 'react'
import { defaultRecapPeriod, weeklyRecap } from '../lib/week.js'
import { shortLabel } from '../lib/date.js'
import Modal from './Modal.jsx'
import { count } from '../lib/presentation.js'

export default function WeeklyRecap({ open, onClose, state, today, children }) {
  const [period, setPeriod] = useState(() => defaultRecapPeriod(state, today))
  const recap = weeklyRecap(state, today, period)
  const dates = `${shortLabel(recap.start)}–${shortLabel(recap.end)}`
  return (
    <Modal open={open} onClose={onClose} title="Your week" subtitle={dates}>
      <div className="segmented mt-3" role="group" aria-label="Recap period">
        {[
          ['last', 'Last week'],
          ['current', 'This week'],
        ].map(([value, label]) => (
          <button
            key={value}
            aria-pressed={period === value}
            className={`segment ${period === value ? 'segment-active' : ''}`}
            onClick={() => setPeriod(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="big mt-7 text-[40px] leading-none">{recap.days ? count(recap.days, 'workout day') : 'No workouts'}</p>
      {recap.progress && (
        <p className="mt-3 text-[17px] font-semibold text-accent">
          Stronger at {recap.progress.name.toLowerCase()}
        </p>
      )}
      {recap.muscles.length > 0 && (
        <ul className="mt-7 space-y-4">
          {recap.muscles.map((m) => (
            <li key={m.name} className="muscle-row">
              <span>{m.name}</span>
              <span className="muscle-bar" aria-hidden="true">
                <u style={{ width: `${(m.sets / Math.max(...recap.muscles.map((x) => x.sets))) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {children}
    </Modal>
  )
}
