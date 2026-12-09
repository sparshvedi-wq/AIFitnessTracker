// The film between signing the plan and the paywall: one set of tally marks
// that becomes a week, survives the bad weeks, fills a year, and spells their
// name. It stays mounted across its six steps so nothing is ever redrawn.
import { useRef, useState } from 'react'
import { TRIAL_INTRO_STEPS } from '../../lib/onboarding.js'
import { TRIAL_DAYS } from '../../lib/onboarding-demo.js'
import { filmCopy, weekDays } from '../../lib/onboarding-ink.js'
import { SCENES } from '../../lib/mark-field.js'
import { Svg, firstName } from './ink-kit.jsx'
import useMarkFilm from './useMarkFilm.js'
import './ink-trial-intro.css'

export const FILM_STEPS = [...TRIAL_INTRO_STEPS, 'paywall-reminder']
const STOPS = [
  ['Today', 'Everything unlocks. You pay nothing.'],
  [`Day ${TRIAL_DAYS - 2}`, 'We remind you it’s ending.'],
  [`Day ${TRIAL_DAYS}`, 'Yearly plan starts, unless you cancel.'],
]

function Copy({ step, copy, name, headingRef, number, leaving = false, onGone }) {
  const Heading = leaving ? 'p' : 'h1'
  return (
    <div className={`ink-film-copy ${leaving ? 'is-leaving' : ''}`} aria-hidden={leaving || undefined} onAnimationEnd={onGone}>
      <Heading ref={headingRef} tabIndex={leaving ? undefined : -1} className="ink-film-title">
        {copy.count ? (
          <>
            <span className="ink-film-count" aria-hidden="true" ref={number}>
              {leaving ? copy.count : 0}
            </span>
            <span className="sr-only">{copy.count} </span>
          </>
        ) : null}
        {step === 'trial-name' && <span className="sr-only">{name || 'You'}. </span>}
        <span className="ink-film-mask">
          <span>{copy.title}</span>
        </span>
      </Heading>
      {copy.line && (
        <p className="ink-film-line" style={copy.late ? { '--wait': '2.35s' } : undefined}>
          <span className="ink-film-mask">
            <span>{copy.line}</span>
          </span>
        </p>
      )}
      {step === 'paywall-reminder' && (
        <ol className="ink-film-stops">
          {STOPS.map(([when, what], i) => (
            <li key={when} style={{ '--i': i }}>
              <b>{when}</b>
              <span>{what}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export default function InkTrialIntro({ step, profile, name, headingRef, goalMode, weeklyGoal, onPrimary, onBack, onExit }) {
  const index = FILM_STEPS.indexOf(step)
  const target = goalMode === 'target' && weeklyGoal >= 1 && weeklyGoal <= 7
  const pace = target ? weeklyGoal : 3
  const total = pace * 52
  const copyOf = (id) => filmCopy(id, profile, { goalMode: target ? 'target' : 'flexible', weeklyGoal: pace })
  const canvas = useRef(null)
  const stage = useRef(null)
  const number = useRef(null)
  // The line they were reading fades while the next one arrives.
  const [shown, setShown] = useState({ step, was: null })
  if (shown.step !== step) setShown({ step, was: shown.step })
  const pointer = useMarkFilm({
    canvas,
    stage,
    scene: SCENES[index],
    pace,
    days: weekDays(pace),
    name: firstName(name),
    onCount: (n) => {
      if (number.current) number.current.textContent = String(n === null ? total : Math.min(n, total))
    },
  })
  const copy = copyOf(step)
  return (
    <div className="ink ink--dark">
      <canvas ref={canvas} className="ink-film-canvas" aria-hidden="true" />
      <div className="ink-frame ink-film" data-film={SCENES[index]}>
        <div className="ink-head">
          {onBack ? (
            <button type="button" className="ink-round" aria-label="Back" onClick={onBack}>
              <Svg d="M15 5l-7 7 7 7" width={2.2} />
            </button>
          ) : (
            <span className="ink-spacer" />
          )}
          <div className="ink-group ink-film-progress" role="img" aria-label={`${index + 1} of ${FILM_STEPS.length}`}>
            {[0, 1, 2, 3].map((i) => (
              <i key={i} className={i <= index ? 'is-on' : ''} />
            ))}
            <b className={index >= 4 ? 'is-on' : ''} />
          </div>
          {import.meta.env.DEV && onExit ? (
            <button type="button" className="ink-round ink-round--ghost" aria-label="Exit setup for testing" onClick={onExit}>
              <Svg d="M6 6l12 12M18 6L6 18" size={14} width={2.4} />
            </button>
          ) : (
            <span className="ink-spacer" />
          )}
        </div>
        <div className="ink-film-stage" ref={stage} {...pointer} />
        <div className="ink-film-words">
          {shown.was && shown.was !== step && (
            <Copy
              key={shown.was}
              step={shown.was}
              copy={copyOf(shown.was)}
              leaving
              onGone={(e) => e.target === e.currentTarget && setShown({ step, was: null })}
            />
          )}
          <Copy key={step} step={step} copy={copy} name={firstName(name)} headingRef={headingRef} number={number} />
        </div>
        <div className="ink-foot">
          <button type="button" className="ink-cta" onClick={onPrimary}>
            {copy.cta}
          </button>
        </div>
      </div>
    </div>
  )
}
