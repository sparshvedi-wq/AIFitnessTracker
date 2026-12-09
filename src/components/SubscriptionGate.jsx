// When an App Store subscription ends (cancelled, refunded or not renewed),
// Tally asks for a plan again before training continues. Everything they
// logged stays on the phone, and they can save a backup from here.
import { useEffect, useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { exportWithPhotoFallback } from '../lib/backup.js'
import { answersLook } from '../lib/look.js'
import { storeBuild, subscriptionStatus } from '../lib/subscription.js'
import PlanSheet from './training/PlanSheet.jsx'
import './training/ink-onboarding.css'
import './training/ink-ending.css'
import './training/ink-look.css'

export default function SubscriptionGate() {
  const { state, toast } = useApp()
  const completed = state.settings.training.completed
  const [lapsed, setLapsed] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!completed || !storeBuild()) return undefined
    let current = true
    // Offline or unsure: keep training. The store's own cache answers offline.
    const check = () =>
      subscriptionStatus()
        .then((status) => current && setLapsed(!status?.active))
        .catch(() => {})
    check()
    const onVisible = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      current = false
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [completed])

  if (!lapsed) return null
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
              Pick up where you left off.
            </h1>
            <p className="ink-pay-line">Choose a plan to keep training with Tally.</p>
            <button type="button" className="ink-gate-backup" disabled={saving} onClick={backup}>
              {saving ? 'Saving…' : 'Save a backup of my data'}
            </button>
          </div>
          <PlanSheet onSubscribed={() => setLapsed(false)} />
        </div>
      </div>
    </div>
  )
}
