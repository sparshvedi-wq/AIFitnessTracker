// The plans, the button that buys one, and what Apple requires beside it:
// the price and its period, the free days, how it renews, Restore, Terms
// and Privacy. Used by the paywall at the end of setup and by the screen a
// lapsed subscription shows.
import { useEffect, useState } from 'react'
import { buyPlan, loadOffer, openLegal, restorePlan } from '../../lib/subscription.js'

const freeLabel = (days) => (days === 7 ? 'week' : `${days} days`)

export default function PlanSheet({ onSubscribed }) {
  const [offer, setOffer] = useState(null)
  const [failed, setFailed] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [plan, setPlan] = useState('year')
  const [busy, setBusy] = useState(null)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    let current = true
    setFailed(null)
    loadOffer()
      .then((next) => {
        if (!current) return
        setOffer(next)
        if (!next.year && next.month) setPlan('month')
      })
      .catch((error) => current && setFailed(error.message || 'Plans couldn’t load. Try again.'))
    return () => {
      current = false
    }
  }, [attempt])

  const chosen = offer?.[plan]
  const trial = chosen?.trialDays || 0

  const buy = async () => {
    if (!chosen || busy) return
    setBusy('buy')
    setMessage(null)
    try {
      const status = await buyPlan(plan)
      if (status?.active) onSubscribed({ plan, trial: Boolean(trial), status })
      else if (status) setMessage('Your purchase is waiting for approval. Tally unlocks once it’s approved.')
    } catch (error) {
      setMessage(error.message || 'The purchase didn’t go through. You haven’t been charged.')
    } finally {
      setBusy(null)
    }
  }

  const restore = async () => {
    if (busy) return
    setBusy('restore')
    setMessage(null)
    try {
      const status = await restorePlan()
      if (status?.active) onSubscribed({ plan: status.plan || plan, trial: Boolean(status.trial), status, restored: true })
      else setMessage('No active subscription was found for this Apple ID.')
    } catch (error) {
      setMessage(error.message || 'Purchases couldn’t be restored. Try again.')
    } finally {
      setBusy(null)
    }
  }

  if (failed)
    return (
      <div className="ink-end-sheet">
        <p className="ink-pay-error" role="alert">{failed}</p>
        <button type="button" className="ink-cta" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
        <Links busy={busy} onRestore={restore} />
      </div>
    )

  const rows = offer
    ? [
        offer.year && ['year', offer.year.trialDays ? `Yearly, ${offer.year.trialDays} days free` : 'Yearly', `${offer.year.perWeek} a week`, offer.year.price],
        offer.month && ['month', 'Monthly', null, offer.month.price],
      ].filter(Boolean)
    : []

  return (
    <div className="ink-end-sheet" aria-busy={!offer || Boolean(busy)}>
      <div className="ink-pay-plans" role="radiogroup" aria-label="Plan">
        {offer
          ? rows.map(([id, label, sub, price]) => (
              <button key={id} type="button" role="radio" aria-checked={plan === id} onClick={() => setPlan(id)}>
                <i aria-hidden="true" />
                <span>
                  {label}
                  {sub && <small>{sub}</small>}
                </span>
                <b>{price}</b>
              </button>
            ))
          : [0, 1].map((i) => <div key={i} className="ink-pay-plan-wait" aria-hidden="true" />)}
      </div>
      <button type="button" className="ink-cta" disabled={!chosen || Boolean(busy)} onClick={buy}>
        {busy === 'buy'
          ? 'One moment…'
          : !chosen
            ? 'Loading plans…'
            : trial
              ? `Start my free ${freeLabel(trial)}`
              : `Subscribe for ${chosen.price}`}
      </button>
      {message ? (
        <p className="ink-pay-error" role="alert">{message}</p>
      ) : (
        <p className="ink-end-note">
          {chosen
            ? trial
              ? `$0 today, then ${chosen.price} a ${plan === 'year' ? 'year' : 'month'}.`
              : `${chosen.price} a ${plan === 'year' ? 'year' : 'month'}.`
            : ' '}{' '}
          Renews automatically until you cancel in Settings, at least a day before it renews.
        </p>
      )}
      <Links busy={busy} onRestore={restore} />
    </div>
  )
}

function Links({ busy, onRestore }) {
  return (
    <p className="ink-pay-links">
      <button type="button" disabled={Boolean(busy)} onClick={onRestore}>
        {busy === 'restore' ? 'Restoring…' : 'Restore purchases'}
      </button>
      <button type="button" onClick={() => openLegal('terms')}>Terms of Use</button>
      <button type="button" onClick={() => openLegal('privacy')}>Privacy Policy</button>
    </p>
  )
}
