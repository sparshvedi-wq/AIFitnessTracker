// The part between signing the plan and the paywall, told like somebody is
// talking to them. Each screen is a few quiet lines that appear one at a time,
// then the one that has to land. Tapping the screen shows the rest at once.
// lib/ending.js decides what it says; the words are in lib/ending-words.js.
import { useState } from 'react'
import {
  LONG_OPTIONS,
  STORY_VERSION,
  bigDay,
  endingStory,
  isAdult,
  isTeen,
  payTimeline,
  toggleAvoid,
  wearOptions,
  whoOptions,
} from '../../lib/ending.js'
import { OFFER_PRICES, offerPricing } from '../../lib/onboarding-demo.js'
import { CHECK, Svg } from './ink-kit.jsx'
import './ink-ending.css'
import './ink-look.css'
import { answersLook } from '../../lib/look.js'

const PRIVATE_QUESTIONS = ['end-why', 'end-who', 'end-wear', 'end-hide', 'end-long']
const COLORED = ['end-wear-dream', 'end-capsule', 'end-day', 'end-them', 'end-feel', 'end-regret', 'paywall-plans']
export const isEndingScreen = (step) =>
  step === 'target-moment' || step === 'paywall-plans' || step.startsWith('end-')
const themeOf = (step) =>
  PRIVATE_QUESTIONS.includes(step) ? 'paper' : COLORED.includes(step) ? 'blue' : 'dark'

const readTime = (text) => 0.65 + text.split(' ').length * 0.19
function pace(lines) {
  let at = 0.1
  const starts = lines.map((line) => {
    const start = at
    at += readTime(line)
    return start
  })
  return [starts, at]
}

function Say({ at, spotlight = false, children }) {
  const lineStyle = { animationDelay: at + 's' }
  return (
    <p className={spotlight ? 'ink-end-say ink-end-spot' : 'ink-end-say'} style={lineStyle}>
      {spotlight && <span aria-hidden="true" style={{ animationDuration: readTime(children) + 's', animationDelay: at + 's' }} />}
      {children}
    </p>
  )
}

function Big({ text, at = 0.4, max = 52, headingRef }) {
  return (
    <h1
      ref={headingRef}
      tabIndex={-1}
      className="ink-end-big"
      style={{ '--ink-end-heading': max + 'px', animationDelay: at + 's' }}
    >
      {text}
    </h1>
  )
}

function Question({ headingRef, title, hint, compact, children }) {
  return (
    <div className="ink-end-ask">
      <h1 ref={headingRef} tabIndex={-1} className="ink-end-title">
        {title}
      </h1>
      {hint && <p className="ink-end-hint">{hint}</p>}
      <div className={compact ? 'ink-end-opts ink-end-opts--compact' : 'ink-end-opts'}>{children}</div>
    </div>
  )
}

/* ── Paywall (development preview until a store is connected) ──────── */

function Paywall({ headingRef, profile, today, story, onSubscribe }) {
  const [plan, setPlan] = useState('year')
  const { year, month } = offerPricing()
  const yearly = plan === 'year'
  const teen = !isAdult(profile)

  return (
    <>
      <div className="ink-end-pitch">
        <Big text={story.pay.title} max={48} at={0.2} headingRef={headingRef} />
        <Say at={1.3}>{teen ? 'Review these options with a parent or guardian.' : story.pay.line}</Say>
      </div>
      <div className="ink-end-sheet">
        <div className="ink-end-plans" role="radiogroup" aria-label="Plan">
          {[
            ['year', 'Yearly', `${year.price} a year`],
            ['month', 'Monthly', `${month.price} a month`],
          ].map(([id, label, price]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={plan === id}
              onClick={() => setPlan(id)}
            >
              <span>{label}</span>
              <b>{price}</b>
            </button>
          ))}
        </div>
        <dl className="ink-end-when">
          {payTimeline(plan, today).map(([when, what]) => (
            <div key={when}>
              <dt>{when}</dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          className="ink-cta"
          onClick={() =>
            onSubscribe({ plan, trial: yearly, price: yearly ? OFFER_PRICES.year : OFFER_PRICES.month })
          }
        >
          {teen ? 'Continue preview' : yearly ? 'Start my free week' : `Subscribe for ${month.price}`}
        </button>
        <p className="ink-end-note">Preview · nothing is charged</p>
      </div>
    </>
  )
}

/* ── The screens ──────────────────────────────────────────────────── */

export default function InkEnding({
  step,
  profile,
  today,
  name,
  set,
  choose,
  headingRef,
  onPrimary,
  onBack,
  onExit,
  onSubscribe,
}) {
  const [told, setTold] = useState(null)
  const story = endingStory(profile, { name })
  const answers = { hide: [], ...profile.story, version: STORY_VERSION }
  const answer = (patch) => ({ story: { ...answers, ...patch } })
  const pay = step === 'paywall-plans'
  const day = step === 'target-moment' ? bigDay(profile) : null
  const screen = day ? { say: [day.place], big: day.hold } : story[step]
  const theme = themeOf(step)
  const privacy = PRIVATE_QUESTIONS.includes(step)
  const [starts, end] = pace(screen?.say || [])
  const continueAt = end + (screen?.big ? Math.max(0.9, readTime(screen.big)) : 0)
  const next = (label) => (
    <button type="button" className="ink-cta ink-end-cta" style={{ animationDelay: continueAt + 's' }} onClick={onPrimary}>
      {label}
    </button>
  )
  const list = (key) => [].concat(answers[key] ?? [])
  const optionsFor = (options, key, toggle) => {
    const selected = list(key)
    const many = Boolean(toggle)
    return (
      <Question headingRef={headingRef} title={screen.title} hint={many ? 'Pick all that fit.' : undefined} compact={key === 'wear'}>
        {options.map(([id, label]) => {
          const checked = selected.includes(id)
          return (
            <button
              key={id}
              type="button"
              role={many ? 'checkbox' : undefined}
              aria-checked={many ? checked : undefined}
              onClick={() => many ? set(answer({ [key]: toggle(selected, id) })) : choose(answer({ [key]: id }))}
            >
              {label}
              {many && <span className="ink-end-box">{checked && <Svg d={CHECK} size={14} width={3.6} />}</span>}
            </button>
          )
        })}
      </Question>
    )
  }
  const toggle = (selected, id) => selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]
  const many = isTeen(profile) ? toggle : null
  let body
  let foot = null
  let required = null
  if (step === 'end-why') {
    body = optionsFor(screen.options.map(([label], i) => [i, label]), 'why', many)
    if (many) required = 'why'
  } else if (step === 'end-who') {
    body = optionsFor(whoOptions(profile), 'who', many)
    if (many) required = 'who'
  } else if (step === 'end-wear') {
    body = optionsFor(wearOptions(profile), 'wear', toggle)
    required = 'wear'
  } else if (step === 'end-hide') {
    body = optionsFor(screen.options.map((label, i) => [i, label]), 'hide', toggleAvoid)
    required = 'hide'
  } else if (step === 'end-long') {
    body = optionsFor(LONG_OPTIONS, 'long', null)
  } else if (pay) {
    body = <Paywall {...{ headingRef, profile, today, story, onSubscribe }} />
  } else if (screen) {
    body = (
      <>
        {screen.say.map((line, i) => (
          <Say key={i} at={starts[i]} spotlight>{line}</Say>
        ))}
        <Big text={screen.big} at={end} headingRef={headingRef} />
      </>
    )
    foot = next(screen.cta || 'Continue')
  }
  if (required) {
    foot = (
      <button type="button" className="ink-cta" disabled={required === 'wear' ? !wearOptions(profile).some(([id]) => list('wear').includes(id)) : !list(required).length} onClick={onPrimary}>
        Continue
      </button>
    )
  }
  const paced = !privacy && !pay
  const close = pay ? () => choose({ offerChoice: null }) : onExit
  const look = answersLook(profile)
  return (
    <div
      data-look={look.color}
      data-letters={look.letters}
      data-tone={look.tone}
      data-energy={look.energy}
      data-play={look.play}
      className={'ink ink-end ink-end--' + theme + (pay ? ' ink-end--pay' : '') + (told === step ? ' is-told' : '')}
    >
      <div className="ink-frame">
        <div className="ink-head">
          {onBack ? (
            <button type="button" className="ink-round" aria-label="Back" onClick={onBack}>
              <Svg d="M15 5l-7 7 7 7" width={2.2} />
            </button>
          ) : <span className="ink-spacer" />}
          {privacy ? (
            <span className="ink-end-private">None of this gets shared.</span>
          ) : null}
          {close ? (
            <button
              type="button"
              className={'ink-round' + (pay ? '' : ' ink-round--ghost')}
              aria-label={pay ? 'Close' : 'Exit setup for testing'}
              onClick={close}
            >
              <Svg d="M6 6l12 12M18 6L6 18" size={pay ? 20 : 14} width={2.4} />
            </button>
          ) : <span className="ink-spacer" />}
        </div>
        {/* Tapping the scene reveals the rest of its text immediately. */}
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <div key={step} className="ink-end-body" onClick={paced ? () => setTold(step) : undefined}>
          {body}
        </div>
        {foot && <div key={step + '-foot'} className="ink-foot">{foot}</div>}
      </div>
    </div>
  )
}
