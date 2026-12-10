// The plans, the button that buys one, and what Apple requires beside it:
// the price and its period, the free days, how it renews, Restore, Terms
// and Privacy. Used by the paywall at the end of setup and by the screen a
// lapsed subscription shows.
import { useEffect, useRef, useState } from 'react'
import {
  buyPlan, isActiveSubscription, loadOffer, onStoreForeground, openLegal, readPendingPurchase,
  rememberPendingPurchase, restorePlan, storeBuild, subscriptionStatus,
} from '../../lib/subscription.js'

const freeLabel = (days) => (days === 7 ? 'week' : `${days} days`)
const PENDING_MESSAGE = 'Tally will check your purchase with the App Store.'

export default function PlanSheet({ onSubscribed, autoResume = true }) {
  const [offer, setOffer] = useState(null)
  const [failed, setFailed] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [plan, setPlan] = useState('year')
  const [busy, setBusy] = useState(null)
  const [pending, setPending] = useState(readPendingPurchase)
  const [message, setMessage] = useState(() => pending ? PENDING_MESSAGE : null)
  const [statusAttempt, setStatusAttempt] = useState(0)
  const action = useRef(null)
  const subscribed = useRef(onSubscribed)
  useEffect(() => { subscribed.current = onSubscribed }, [onSubscribed])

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
  useEffect(() => {
    if (!storeBuild() || busy || (!autoResume && !pending)) return
    let current = true
    let checking = false
    const check = async () => {
      if (checking || action.current) return
      checking = true
      try {
        const status = await subscriptionStatus({ refresh: pending })
        if (current && !action.current && isActiveSubscription(status)) {
          rememberPendingPurchase(false)
          subscribed.current({ plan: status.plan || 'year', trial: Boolean(status.trial), status })
        }
      } catch {
        // Keep Restore and the status check available while the store is unreachable.
      } finally {
        checking = false
      }
    }
    void check()
    const stopWatching = onStoreForeground(check)
    const poll = pending ? setInterval(() => {
      if (document.visibilityState === 'visible') void check()
    }, 30_000) : null
    return () => {
      current = false
      stopWatching()
      if (poll) clearInterval(poll)
    }
  }, [autoResume, busy, pending, statusAttempt])

  const buy = async () => {
    if (!chosen || action.current) return
    action.current = 'buy'
    setBusy('buy')
    setMessage(null)
    try {
      const status = await buyPlan(plan)
      if (isActiveSubscription(status)) {
        rememberPendingPurchase(false)
        onSubscribed({ plan: status.plan || plan, trial: Boolean(status.trial), status })
      } else if (status) {
        rememberPendingPurchase(true)
        setPending(true)
        setMessage(status.pending
          ? 'Your purchase is waiting for approval. Tally checks again automatically.'
          : 'We’re checking your membership with the App Store.')
      }
    } catch (error) {
      setMessage(error.message || 'The purchase didn’t go through. You haven’t been charged.')
    } finally {
      action.current = null
      setBusy(null)
    }
  }

  const restore = async () => {
    if (action.current) return
    action.current = 'restore'
    setBusy('restore')
    setMessage(null)
    try {
      const status = await restorePlan()
      if (isActiveSubscription(status)) {
        rememberPendingPurchase(false)
        onSubscribed({ plan: status.plan || plan, trial: Boolean(status.trial), status, restored: true })
      } else setMessage('No active subscription was found for this Apple ID.')
    } catch (error) {
      setMessage(error.message || 'Purchases couldn’t be restored. Try again.')
    } finally {
      action.current = null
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
        {pending && (
          <button type="button" className="ink-link" disabled={Boolean(busy)} onClick={() => setStatusAttempt((n) => n + 1)}>
            Check purchase status
          </button>
        )}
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
      <button type="button" className="ink-cta" disabled={(!chosen && !pending) || Boolean(busy)}
        onClick={pending ? () => setStatusAttempt((n) => n + 1) : buy}>
        {busy === 'buy'
          ? 'One moment…'
          : pending
            ? 'Check purchase status'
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
      {pending && (
        <button type="button" className="ink-link" disabled={Boolean(busy)} onClick={() => {
          rememberPendingPurchase(false)
          setPending(false)
          setMessage(null)
        }}>
          Back to plans
        </button>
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
