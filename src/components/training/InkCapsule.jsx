// The photo time capsule, adults only, right after they sign their plan: seal
// today's photos for three months, then say whether AI may look them over. A
// yes lines up the checks here; the look-over itself runs once their plan
// starts (after the paywall), so nothing is sent or spent before then.
import { useEffect, useState } from 'react'
import { useApp } from '../../store/AppContext.jsx'
import { capsuleDay, capsuleOpensOn, daysBetween } from '../../lib/capsule.js'
import { photoDraft } from '../../lib/photo-draft.js'
import { PRIORITY_AREAS } from '../../lib/photo-priorities.js'
import { CHECK, Kicker, Option, Svg, Text, Title, delay } from './ink-kit.jsx'
import { reducedMotion } from './story-kit.jsx'
import './ink-capsule.css'

const LOCK = ['M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z', 'M8 11V8a4 4 0 0 1 8 0v3']
const short = (key) => capsuleDay(key).replace(/^(\w{3})\w*/, '$1')

/** The capsule, closed, with the day it opens on its front. */
function Box({ opensOn, glow = false }) {
  return (
    <div className={`cap-box ${glow ? 'is-glow' : ''}`} aria-hidden="true">
      <i className="cap-band" />
      <Svg d={LOCK} size={58} width={1.8} />
      <small>Opens {short(opensOn)}</small>
    </div>
  )
}

export function Capsule({ headingRef, today, choose }) {
  return (
    <div className="cap-screen">
      <div className="cap-center">
        <Box opensOn={capsuleOpensOn(today)} glow />
        <Title headingRef={headingRef} big className="ink-rise">
          Lock today away.
        </Title>
        <p className="ink-line ink-rise" style={delay(0.3)}>
          Three photos, sealed for three months. Then see how far you came.
        </p>
      </div>
      <div className="ink-foot cap-foot">
        <button type="button" className="ink-cta" onClick={() => choose({ photoCapsule: { want: true } })}>
          Start my capsule
        </button>
        <button type="button" className="ink-link" onClick={() => choose({ photoCapsule: null, baselineMode: 'none' })}>
          Not now
        </button>
        <button type="button" className="ink-link cap-quiet" onClick={() => choose({ photoCapsule: null, baselineMode: 'manual' })}>
          Just height and weight
        </button>
      </div>
    </div>
  )
}

/** The photo drops in, the lid closes, the lock clicks. */
export function CapsuleSealed({ headingRef, profile, onPrimary }) {
  const { photoPreviews } = useApp()
  const c = profile.photoCapsule || {}
  const front = photoPreviews?.[c.checkinId]?.front
  const days = daysBetween(c.sealedOn, c.opensOn)
  return (
    <div className="cap-screen">
      <div className="cap-center">
        <div className="cap-seal" aria-hidden="true">
          <div className="cap-photo">{front ? <img src={front} alt="" /> : <i />}</div>
          <div className="cap-base" />
          <div className="cap-lid" />
          <span className="cap-lock">
            <Svg d={LOCK} size={26} width={2.4} />
          </span>
        </div>
        <p className="cap-days ink-rise" style={delay(1.6)}>
          {days}
          <small> days</small>
        </p>
        <Title headingRef={headingRef} className="cap-sealed-title ink-rise" style={delay(1.9)}>
          Sealed. Opens {capsuleDay(c.opensOn)}.
        </Title>
      </div>
      <div className="ink-foot cap-foot">
        <button type="button" className="ink-cta" onClick={onPrimary}>
          Continue
        </button>
        <p className="cap-note">Open it early any time from You.</p>
      </div>
    </div>
  )
}

export function CapsuleAI({ headingRef, profile, set, onPrimary }) {
  const c = profile.photoCapsule || {}
  const pick = (ai) => set({ photoCapsule: { ...c, ai } })
  return (
    <div className="cap-screen">
      <Kicker>Optional</Kicker>
      <Title headingRef={headingRef}>Want Tally to look them over?</Title>
      <p className="cap-sub">
        AI checks {PRIORITY_AREAS.length} areas, shoulders to calves, and shapes your plan around them.
      </p>
      <div className="ink-opts" role="radiogroup" aria-label="AI look-over" style={{ marginTop: 22 }}>
        <Option ring on={c.ai === 'yes'} onClick={() => pick('yes')}>
          <Text title="Yes, look them over" />
        </Option>
        <Option ring on={c.ai === 'no'} onClick={() => pick('no')}>
          <Text title="Just keep them sealed" />
        </Option>
      </div>
      <p className="cap-note cap-note--paper">Runs once your plan starts. The capsule stays sealed either way.</p>
      <div className="ink-foot cap-foot">
        <button
          type="button"
          className="ink-cta"
          disabled={!c.ai}
          onClick={() => {
            // Sealed only: the copy kept for a look-over isn't needed.
            if (c.ai === 'no') void photoDraft('clear').catch(() => {})
            onPrimary()
          }}
        >
          Continue
        </button>
      </div>
    </div>
  )
}

/**
 * The checks line up one by one. Nothing is looked at yet, so the screen only
 * says what is ready to run, never what was found.
 */
const SCAN_MS = 340
export function CapsuleScan({ headingRef, profile, onPrimary }) {
  const n = PRIORITY_AREAS.length
  const [at, setAt] = useState(() => (reducedMotion() ? n : 0))
  useEffect(() => {
    if (at >= n) return undefined
    const timer = setTimeout(() => setAt((i) => i + 1), at ? SCAN_MS : 700)
    return () => clearTimeout(timer)
  }, [at, n])
  const done = at >= n
  return (
    <div className="cap-screen">
      <div className="cap-center">
        <div className={`cap-ring ${done ? 'is-done' : ''}`} aria-hidden="true">
          <Box opensOn={profile.photoCapsule?.opensOn} />
          {!done && <span className="cap-sweep" />}
        </div>
        <p className="cap-count" aria-live="polite">
          {done ? `${n} checks ready` : `Lining up ${at + 1} of ${n}`}
        </p>
        <ul className="cap-areas" aria-hidden="true">
          {PRIORITY_AREAS.map(([id, label], i) => (
            <li key={id} className={i < at ? 'is-on' : ''}>
              {i < at && <Svg d={CHECK} size={11} width={3.4} />}
              {label}
            </li>
          ))}
        </ul>
        {done && (
          <>
            <Title headingRef={headingRef} big className="ink-rise">
              Tally’s ready to look.
            </Title>
            <p className="ink-line ink-rise" style={delay(0.3)}>
              It runs once your plan starts. Then see what it notices.
            </p>
          </>
        )}
      </div>
      <div className="ink-foot cap-foot">
        <button type="button" className="ink-cta" disabled={!done} onClick={onPrimary}>
          Continue
        </button>
      </div>
    </div>
  )
}
