import { useState } from 'react'
import { ageProfile, checkAgeChoice } from '../lib/ai-privacy.js'
import { isNativeApp } from '../lib/native.js'
import { useApp } from '../store/AppContext.jsx'

/** Shown instead of the app to anyone who said they are under 13. */
export default function AgeBlocked() {
  const { state, dispatch } = useApp()
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState('')
  const training = state.settings.training
  const canCorrect = import.meta.env.DEV && isNativeApp() && training.ageGroup === 'under-13'

  const correctAge = async () => {
    setChecking(true)
    setMessage('')
    try {
      const { ageGroup } = await checkAgeChoice('13-17')
      if (ageGroup !== '13-17') {
        setMessage('Tally couldn’t confirm your age range.')
        return
      }
      const correctProfile = (profile) => ({
        ...ageProfile(profile, ageGroup),
        ageBand: undefined,
        exactAge: undefined,
        ageBlocked: false,
      })
      const next = correctProfile(training)
      if (next.onboardingDraft?.profile) {
        next.onboardingDraft = { ...next.onboardingDraft, profile: correctProfile(next.onboardingDraft.profile) }
      }
      dispatch({ type: 'UPDATE_SETTINGS', patch: { training: next } })
    } finally {
      setChecking(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-full max-w-xl flex-col justify-center bg-bg px-[22px] pb-[max(env(safe-area-inset-bottom),32px)] pt-[max(env(safe-area-inset-top),32px)] text-ink">
      <h1 className="font-display text-[44px] font-semibold leading-[1.02] tracking-[-0.02em] [text-wrap:balance]">
        Tally is for ages 13 and up.
      </h1>
      <p className="mt-4 text-[18px] font-medium text-muted">Thanks for stopping by.</p>
      {canCorrect && (
        <div className="mt-6">
          <p className="mb-3 text-muted">If you chose the wrong age by mistake, you can correct it here.</p>
          <button type="button" className="btn-primary" disabled={checking} onClick={correctAge}>
            I’m 13–17
          </button>
          {message && <p role="status" className="mt-3 text-muted">{message}</p>}
        </div>
      )}
    </main>
  )
}
