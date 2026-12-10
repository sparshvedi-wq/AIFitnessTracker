// When an App Store subscription ends (cancelled, refunded or not renewed),
// Tally asks for a plan again before training continues. Everything they
// logged stays on the phone, and they can save a backup from here.
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { exportWithPhotoFallback } from '../lib/backup.js'
import { answersLook } from '../lib/look.js'
import { createSubscriptionAccess, onStoreForeground, rememberPendingPurchase, subscriptionStatus } from '../lib/subscription.js'
import useDialogAccessibility from './useDialogAccessibility.js'
import PlanSheet from './training/PlanSheet.jsx'
import './training/ink-onboarding.css'
import './training/ink-ending.css'
import './training/ink-look.css'

export default function SubscriptionGate({ children }) {
  const { state, toast } = useApp()
  const [access, setAccess] = useState({ mode: 'checking', status: null })
  const [saving, setSaving] = useState(false)
  const gate = useRef(null)
  const controller = useRef(null)
  const locked = access.mode !== 'active'
  useDialogAccessibility(gate, locked, null)

  useEffect(() => {
    const accessCheck = createSubscriptionAccess(subscriptionStatus, (mode, status) => {
      if (mode === 'active') rememberPendingPurchase(false)
      setAccess({ mode, status })
    })
    controller.current = accessCheck
    void accessCheck.refresh()
    const stopWatching = onStoreForeground(accessCheck.refresh)
    return () => {
      stopWatching()
      accessCheck.dispose()
      controller.current = null
    }
  }, [])

  useEffect(() => {
    const untilExpiry = Date.parse(access.status?.expires) - Date.now()
    if (!(untilExpiry > 0)) return
    const timer = setTimeout(() => { void controller.current?.refresh() }, Math.min(untilExpiry + 100, 2_147_483_647))
    return () => clearTimeout(timer)
  }, [access])

  if (!locked) return children
  const look = answersLook(state.settings.training)
  const backup = async () => {
    setSaving(true)
    try {
      await exportWithPhotoFallback(state, toast)
    } catch {
      toast('The backup couldn’t be saved. Try again.', 'info')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div
      ref={gate}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gate-title"
      data-look={look.color}
      data-letters={look.letters}
      data-tone={look.tone}
      data-energy={look.energy}
      data-play={look.play}
      className="ink ink-end ink-end--blue ink-end--pay ink-gate"
    >
      <div className="ink-frame">
        <div className="ink-end-body">
          <div className="ink-pay-pitch">
            <div className="ink-pay-card">
              <p>Everything you logged is still here.</p>
            </div>
            <h1 id="gate-title" className="ink-pay-title">
              {access.mode === 'checking' ? 'Checking your membership' : access.mode === 'unavailable' ? 'Couldn’t verify membership' : 'Pick up where you left off.'}
            </h1>
            <p className="ink-pay-line" role="status">
              {access.mode === 'checking' ? 'One moment…' : access.mode === 'unavailable' ? 'Connect to the internet and check again.' : 'Choose a plan to keep training with Tally.'}
            </p>
            <button type="button" className="ink-gate-backup" disabled={saving} onClick={backup}>
              {saving ? 'Saving…' : 'Save a backup of my data'}
            </button>
          </div>
          {access.mode === 'unavailable' && (
            <button type="button" className="ink-cta" onClick={() => {
              setAccess({ mode: 'checking', status: null })
              void controller.current?.refresh()
            }}>
              Check again
            </button>
          )}
          {access.mode !== 'checking' && (
            <PlanSheet autoResume={false} onSubscribed={({ status }) => controller.current?.accept(status)} />
          )}
        </div>
      </div>
    </div>
  )
}
