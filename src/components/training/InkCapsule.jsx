// The photo time capsule, adults only, right after they sign their plan: seal
// today's photos for three months, then say whether AI may look them over. A
// yes walks through the areas here; the look-over itself runs once their plan
// starts (after the paywall), so nothing is sent or spent before then.
import { Fragment, useEffect, useId, useState } from 'react'
import { useApp } from '../../store/AppContext.jsx'
import { BODY_REGIONS, BODY_RENDER } from '../../lib/body-regions.js'
import { capsuleDay, capsuleOpensOn, daysBetween } from '../../lib/capsule.js'
import { onboardingImage } from '../../lib/onboarding-art.js'
import { photoDraft } from '../../lib/photo-draft.js'
import { PRIORITY_AREAS, areaLabel } from '../../lib/photo-priorities.js'
import usePhotoReviewAvailability from '../../lib/usePhotoReviewAvailability.js'
import { Kicker, Option, Svg, Text, Title } from './ink-kit.jsx'
import { reducedMotion, useCountUp } from './story-kit.jsx'
import './ink-capsule.css'

const LOCK = ['M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z', 'M8 11V8a4 4 0 0 1 8 0v3']
const short = (key) => capsuleDay(key).replace(/^(\w{3})\w*/, '$1')
const VIEWS = [
  ['side', onboardingImage('m1-photo-side.webp')],
  ['front', BODY_RENDER.front],
  ['back', BODY_RENDER.back],
]

/** Steps on a timer, from 0 to `last`. Reduced motion starts at the end. */
function usePhase(last, times) {
  const [at, setAt] = useState(() => (reducedMotion() ? last : 0))
  useEffect(() => {
    if (at >= last) return undefined
    const timer = setTimeout(() => setAt((i) => i + 1), times(at))
    return () => clearTimeout(timer)
  }, [at, last, times])
  return at
}

/**
 * A keepsake box in their answer colour, drawn in 3D with CSS. The three
 * photos stand in it as cards; `phases` says how far the sealing has got.
 */
function Keepsake({ photos = {}, opensOn, phases = [] }) {
  const cls = phases.map((p) => `is-${p}`).join(' ')
  return (
    <div className={`cbx-scene ${cls}`} aria-hidden="true">
      <i className="cbx-shadow" />
      <div className="cbx-sway">
        <div className="cbx">
          <i className="cbx-face cbx-floor" />
          <i className="cbx-face cbx-back" />
          <i className="cbx-face cbx-left" />
          {VIEWS.map(([view, stand], i) => (
            <figure key={view} className="cbx-card" style={{ '--i': i }}>
              <span className={photos[view] ? 'is-photo' : ''}>
                <img src={photos[view] || stand} alt="" />
              </span>
              <figcaption>{view}</figcaption>
            </figure>
          ))}
          <i className="cbx-face cbx-right" />
          <div className="cbx-face cbx-front">
            <span className="cbx-sticker">
              <small>Opens</small>
              {short(opensOn)}
              <b className="cbx-stamp">Sealed</b>
            </span>
            <span className="cbx-lock">
              <Svg d={LOCK} size={22} width={2.4} />
            </span>
          </div>
          <div className="cbx-lid">
            <i className="cbx-face cbx-lid-top" />
            <i className="cbx-face cbx-lid-back" />
            <i className="cbx-face cbx-lid-side cbx-lid-l" />
            <i className="cbx-face cbx-lid-side cbx-lid-r" />
            <i className="cbx-face cbx-lid-front" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function Capsule({ headingRef, today, choose }) {
  return (
    <div className="cap-screen">
      <div className="cap-center">
        <Keepsake opensOn={capsuleOpensOn(today)} phases={['rise']} />
        <div>
          <Title headingRef={headingRef} big className="ink-rise">
            Lock today away.
          </Title>
          <p className="ink-line ink-rise cap-line">Three photos, sealed for three months. Then see how far you came.</p>
        </div>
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

// Their photos stand up in the box, sink in one by one, the lid shuts, the
// lock drops, the sticker gets stamped, then the countdown.
const SEAL = ['rise', 'sink', 'lid', 'lock', 'stamp', 'done']
const SEAL_MS = [1500, 1000, 750, 450, 450]
const sealTime = (at) => SEAL_MS[at]

export function CapsuleSealed({ headingRef, profile, onPrimary }) {
  const { photoPreviews } = useApp()
  const c = profile.photoCapsule || {}
  const at = usePhase(SEAL.length - 1, sealTime)
  const done = at === SEAL.length - 1
  const days = useCountUp(daysBetween(c.sealedOn, c.opensOn), 900, done)
  return (
    <div className="cap-screen">
      <div className="cap-center">
        <Keepsake photos={photoPreviews?.[c.checkinId] || {}} opensOn={c.opensOn} phases={SEAL.slice(0, at + 1)} />
        <div className={`cap-after ${done ? 'is-on' : ''}`}>
          <p className="cap-days">
            {days}
            <small> days</small>
          </p>
          <Title headingRef={headingRef} className="cap-sealed-title">
            Sealed. Opens {capsuleDay(c.opensOn)}.
          </Title>
        </div>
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

export function CapsuleAI({ headingRef, profile, set, choose, onPrimary }) {
  const c = profile.photoCapsule || {}
  const pick = (ai) => set({ photoCapsule: { ...c, ai } })
  const available = usePhotoReviewAvailability(true, import.meta.env.DEV && profile.baselineMode === 'test')
  if (available !== true) {
    return (
      <div className="cap-screen">
        <Title headingRef={headingRef}>Your photos stay sealed</Title>
        <p className="cap-sub">{available === null ? 'Checking online review…' : 'Online review is unavailable.'}</p>
        <div className="ink-foot cap-foot">
          <button type="button" className="ink-cta" onClick={() => {
            void photoDraft('clear').catch(() => {})
            choose({ photoCapsule: { ...c, ai: 'no' } })
          }}>
            Continue
          </button>
        </div>
      </div>
    )
  }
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

/*
 * The look-over, area by area, top to bottom. Each row: area id, which body (or bodies),
 * the BODY_REGIONS area it paints, the part of it ('top'/'low' split the back
 * at the waist, 'thigh'/'calf' split the legs at the knee) and where the beam
 * stops, in the renders' 1024 × 1536 frame.
 */
const SCAN = [
  ['shoulders', 'front', 'Shoulders', null, 365],
  ['chest', 'front', 'Chest', null, 385],
  ['upperBack', 'back', 'Back', 'top', 400],
  ['biceps', 'front', 'Biceps', null, 478],
  ['triceps', 'back', 'Triceps', null, 488],
  ['core', 'front', 'Core', null, 540],
  ['lowerBack', 'back', 'Back', 'low', 552],
  ['glutes', 'back', 'Glutes', null, 735],
  ['quads', 'front', 'Legs', 'thigh', 915],
  ['hamstrings', 'back', 'Legs', 'thigh', 940],
  ['calves', ['front', 'back'], 'Legs', 'calf', 1235],
]
const PART = { top: [0, 455], low: [455, 1536], thigh: [0, 1075], calf: [1075, 1536] }
const MIRROR = 'translate(1024 0) scale(-1 1)'
const SCAN_MS = 380
const scanTime = (at) => (at ? SCAN_MS : 650)
const two = (n) => String(n).padStart(2, '0')

function ScanBody({ side, at, id }) {
  const regions = BODY_REGIONS[side]
  return (
    <figure className="scan-body">
      <img src={BODY_RENDER[side]} alt="" />
      <svg viewBox="0 0 1024 1536" aria-hidden="true">
        <defs>
          {Object.entries(PART).map(([part, [y0, y1]]) => (
            <clipPath key={part} id={`${id}-${side}-${part}`}>
              <rect x="0" y={y0} width="1024" height={y1 - y0} />
            </clipPath>
          ))}
        </defs>
        {SCAN.map(([area, body, region, part], i) => {
          if (![].concat(body).includes(side)) return null
          const paths = regions.find((r) => r.area === region)
          return (
            <g key={area} className={i < at ? 'is-on' : ''} clipPath={part ? `url(#${id}-${side}-${part})` : undefined}>
              {paths.paths.map((d) => (
                <Fragment key={d}>
                  <path d={d} />
                  {paths.mirror && <path d={d} transform={MIRROR} />}
                </Fragment>
              ))}
            </g>
          )
        })}
      </svg>
      <figcaption>{side}</figcaption>
    </figure>
  )
}

/** Tally marks, one per area: four down, the fifth across their middle. */
function Marks({ on }) {
  const marks = []
  for (let i = 0; i < SCAN.length; i++) {
    const group = Math.floor(i / 5)
    const x = group * 46 + (i % 5) * 9
    const strike = i % 5 === 4
    marks.push(
      strike ? (
        <line key={i} x1={x - 41.5} y1="24" x2={x - 3.5} y2="6" className={`is-strike ${i < on ? 'is-on' : ''}`} pathLength="1" />
      ) : (
        <line key={i} x1={x} y1="3" x2={x} y2="27" className={i < on ? 'is-on' : ''} pathLength="1" />
      ),
    )
  }
  return (
    <svg className="scan-marks" viewBox="-8 0 128 30" aria-hidden="true">
      <g className="scan-ghost">{marks}</g>
      <g>{marks}</g>
    </svg>
  )
}

export function CapsuleScan({ headingRef, onPrimary }) {
  const n = SCAN.length
  const at = usePhase(n, scanTime)
  const done = at >= n
  const id = useId().replace(/:/g, '')
  const beam = SCAN[Math.max(0, at - 1)][4]
  return (
    <div className="cap-screen">
      <div className="cap-center scan-center">
        <div className={`scan-bed ${done ? 'is-done' : ''} ${at ? 'is-going' : ''}`}>
          <ScanBody side="front" at={at} id={id} />
          <ScanBody side="back" at={at} id={id} />
          <i className="scan-beam" style={{ top: `calc((100% - 18px) * ${(beam / 1536).toFixed(4)})` }} />
        </div>
        <div className="scan-read">
          <Marks on={at} />
          <span className="scan-count" aria-hidden="true">
            {two(at)}
            <small> / {two(n)}</small>
          </span>
        </div>
        <div className="scan-slot">
          <p className={`scan-area ${done ? '' : 'is-on'}`} aria-hidden="true">
            {at > 0 && !done && (
              <span key={at} className="scan-word">
                {areaLabel(SCAN[at - 1][0])}
              </span>
            )}
          </p>
          <div className="scan-done" aria-live="polite">
            {done && (
              <>
                <Title headingRef={headingRef} className="ink-rise">
                  Tally has checked {PRIORITY_AREAS.length} different areas.
                </Title>
                <p className="ink-line ink-rise scan-next">Continue to see your results.</p>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="ink-foot cap-foot">
        <button type="button" className="ink-cta" disabled={!done} onClick={onPrimary}>
          Continue
        </button>
      </div>
    </div>
  )
}
