// The photo time capsule on You: a countdown while it's sealed (with a way to
// open it early), then "Then and now" once it opens.
import { useState } from 'react'
import { useApp } from '../../store/AppContext.jsx'
import { capsuleDay, capsuleOf, daysBetween, isSealed } from '../../lib/capsule.js'
import { shortLabel } from '../../lib/date.js'
import Icon from '../Icon.jsx'

export default function CapsuleCard({ onPhotos }) {
  const { state, dispatch, today, photoPreviews } = useApp()
  const [asking, setAsking] = useState(false)
  const capsule = capsuleOf(state.checkins)
  if (!capsule) return null
  const { sealedOn, opensOn } = capsule.capsule
  if (isSealed(capsule, today)) {
    const left = daysBetween(today, opensOn)
    const total = Math.max(1, daysBetween(sealedOn, opensOn))
    return (
      <section className="dash-panel capsule-card" aria-label="Photo time capsule">
        <p className="capsule-kicker">Time capsule</p>
        <p className="capsule-left">
          {left}
          <small>{left === 1 ? ' day' : ' days'}</small>
        </p>
        <p className="capsule-line">Sealed {shortLabel(sealedOn)}. Opens {capsuleDay(opensOn)}.</p>
        <div className="capsule-bar" aria-hidden="true">
          <i style={{ width: `${Math.round(((total - left) / total) * 100)}%` }} />
        </div>
        {asking ? (
          <div className="capsule-ask">
            <span>Open it now?</span>
            <button
              type="button"
              onClick={() =>
                dispatch({ type: 'SAVE_CHECKIN', checkin: { ...capsule, capsule: { ...capsule.capsule, openedOn: today } } })
              }
            >
              Open
            </button>
            <button type="button" onClick={() => setAsking(false)}>
              Keep it sealed
            </button>
          </div>
        ) : (
          <button type="button" className="capsule-early" onClick={() => setAsking(true)}>
            Open early
          </button>
        )}
      </section>
    )
  }
  // Open: the sealed photo beside the newest one taken since, if there is one.
  const then = photoPreviews?.[capsule.id]?.front
  const latest = state.checkins
    .filter((c) => !c.capsule && c.createdAt > capsule.createdAt && photoPreviews?.[c.id]?.front)
    .sort((a, b) => b.createdAt - a.createdAt)[0]
  const now = latest && photoPreviews[latest.id].front
  const workouts = state.workouts.filter((w) => (w.date || '') >= sealedOn).length
  return (
    <section className="dash-panel capsule-card" aria-label="Your time capsule is open">
      <p className="capsule-kicker">Your capsule is open</p>
      <p className="capsule-then-title">Then and now.</p>
      <div className="capsule-pair">
        <figure>
          {then ? <img src={then} alt={`You on ${shortLabel(sealedOn)}`} /> : <i />}
          <figcaption>{shortLabel(sealedOn)}</figcaption>
        </figure>
        <figure>
          {now ? (
            <img src={now} alt={`You on ${shortLabel(latest.date)}`} />
          ) : (
            <button type="button" onClick={onPhotos}>
              <Icon name="camera" size={26} />
              Take today’s
            </button>
          )}
          <figcaption>{now ? shortLabel(latest.date) : 'Today'}</figcaption>
        </figure>
      </div>
      <p className="capsule-line">
        {sealedOn === today
          ? 'Sealed today.'
          : `${daysBetween(sealedOn, today)} days. ${workouts} ${workouts === 1 ? 'workout' : 'workouts'}.`}
      </p>
    </section>
  )
}
