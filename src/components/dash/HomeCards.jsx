// The cards under today's workout. Which ones show is decided in lib/home-cards.js.
import { useMemo, useState } from 'react'
import { useApp } from '../../store/AppContext.jsx'
import { homeCards } from '../../lib/home-cards.js'
import { areaRecovery } from '../../lib/recovery-view.js'
import { exerciseTrend } from '../../lib/history-insights.js'
import { fmtNum, personalBests, weekStart } from '../../lib/workout.js'
import { tallySessions } from '../../lib/milestones.js'
import { profileOf, todayChoice } from '../../lib/planner.js'
import { resolvePlace } from '../../lib/places.js'
import { shortSessionRequest } from '../../lib/flexible-training.js'
import { sportById } from '../../lib/sports.js'
import { bodyweights } from '../workout/useStartWorkout.js'
import { LineChart, TallyRow } from '../Ink.jsx'
import Icon from '../Icon.jsx'
import { WeightSheet } from './Sheets.jsx'

function Card({ title, onClick, dark = false, children }) {
  return (
    <button type="button" className={`home-card ${dark ? 'is-dark' : ''}`} onClick={onClick}>
      <b>{title}</b>
      {children}
    </button>
  )
}
const Value = ({ children, unit, small }) => (
  <span className={`big home-card-value ${small ? 'is-small' : ''}`}>
    {children}
    {unit && <small>{unit}</small>}
  </span>
)

function Muscles({ today, now, nav }) {
  const { state } = useApp()
  const rows = useMemo(() => areaRecovery(state, today, now), [state, today, now])
  return (
    <Card title="Muscles" onClick={() => nav.go('progress', 'muscles')}>
      {rows.length ? (
        <span className="home-card-bars">
          {rows.slice(0, 3).map((r) => (
            <span key={r.label}>
              <em>{r.label}</em>
              <i>
                <u style={{ width: `${r.avoid ? 0 : r.values[0]}%` }} />
              </i>
            </span>
          ))}
        </span>
      ) : (
        <Value small>Ready</Value>
      )}
    </Card>
  )
}

function Workouts({ today, nav }) {
  const { state } = useApp()
  const total = tallySessions(state.workouts, today).length
  return (
    <Card title="Workouts" dark onClick={() => nav.go('progress', 'workouts')}>
      {total > 0 && <TallyRow count={total} groups={2} />}
      <Value>{total}</Value>
    </Card>
  )
}

function Lift({ today, nav }) {
  const { state } = useApp()
  const unit = state.settings.weightUnit
  const real = state.workouts.filter((w) => !w.sample && w.date <= today)
  // Their target lift if they set one, or the newest best.
  const lifts = personalBests(real, unit).filter((b) => b.weighted && b.weight > 0 && b.assistance == null)
  const best =
    lifts.find((b) => b.exId === state.settings.liftGoal?.exId) ||
    lifts.sort((a, b) => b.date.localeCompare(a.date))[0]
  const trend = best ? exerciseTrend(state.workouts, best.exId, unit, today).map((r) => r.value) : []
  return (
    <Card title={best?.name || 'Best lift'} onClick={() => nav.go('progress', 'lifts')}>
      {best ? (
        <>
          {trend.length > 2 && (
            <LineChart
              values={trend.slice(-12)}
              height={36}
              fill={false}
              dotless
              minSpan={best.weight * 0.25}
            />
          )}
          <Value unit={unit}>{fmtNum(best.weight)}</Value>
        </>
      ) : (
        <Icon name="trend" size={34} className="mt-auto text-accent" />
      )}
    </Card>
  )
}

function Weight({ today }) {
  const { state, dispatch, toast } = useApp()
  const [open, setOpen] = useState(false)
  const unit = state.settings.weightUnit
  const values = bodyweights(state.metrics)
    .filter((w) => w.date <= today)
    .map((w) => w.value)
  return (
    <>
      <Card title="Weight" onClick={() => setOpen(true)}>
        {values.length > 2 && <LineChart values={values.slice(-12)} height={36} fill={false} dotless />}
        {values.length ? (
          <Value unit={unit}>{fmtNum(values.at(-1))}</Value>
        ) : (
          <Icon name="plus" size={34} className="mt-auto text-accent" />
        )}
      </Card>
      {open && (
        <WeightSheet
          onClose={() => setOpen(false)}
          unit={unit}
          today={today}
          last={values.at(-1)}
          onSave={(date, weight) => {
            dispatch({ type: 'SET_METRIC', date, patch: { weight, sampleWeight: false } })
            toast('Weight saved')
          }}
        />
      )}
    </>
  )
}

function Minutes({ today, nav }) {
  const { state } = useApp()
  const from = weekStart(today)
  const seconds = tallySessions(state.workouts, today)
    .filter((w) => w.date >= from)
    .reduce((n, w) => n + (w.durationSec || 0), 0)
  return (
    <Card title="This week" onClick={() => nav.go('progress', 'workouts')}>
      {seconds >= 60 ? <Value unit="min">{Math.round(seconds / 60)}</Value> : <Value small>Not yet</Value>}
    </Card>
  )
}

export default function HomeCards({ today, now, nav, start, onTune }) {
  const { state } = useApp()
  const p = profileOf(state)
  const cards = homeCards(state)
  if (!cards.length) return null
  const sport = p.lastSport || p.sports?.[0]
  const place = resolvePlace(p, todayChoice(state, today).location || p.location)
  const CARD = {
    muscles: <Muscles today={today} now={now} nav={nav} />,
    workouts: <Workouts today={today} nav={nav} />,
    lift: <Lift today={today} nav={nav} />,
    weight: <Weight today={today} />,
    minutes: <Minutes today={today} nav={nav} />,
    quick: (
      <Card title="Short on time?" dark onClick={() => start(shortSessionRequest())}>
        <Value unit="min">10</Value>
      </Card>
    ),
    warmup: (
      <Card title="Warm-up" onClick={() => start({ kind: 'sport', sport, items: [] })}>
        <Value small>{sport ? sportById(sport).name : 'Any sport'}</Value>
      </Card>
    ),
    place: (
      <Card title="Today at" onClick={onTune}>
        <Value small>{place.name}</Value>
      </Card>
    ),
  }
  return (
    <div className="home-cards">
      {cards.map((id) => (
        <div key={id}>{CARD[id]}</div>
      ))}
    </div>
  )
}
