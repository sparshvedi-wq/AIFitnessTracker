// First-run setup, four chapters: one question a screen, a short moment after
// most answers, and a page closing each chapter that says the answers back.
// Nothing here shows numbers or how the planner works; the screens show what
// training will feel like. TrainingProfile owns the answers and the step.
import { useEffect, useRef, useState } from 'react'
import './ink-onboarding.css'
import { ONBOARDING_ART } from '../../lib/onboarding-art.js'
import { REASON_OPTIONS, REASON_BARRIERS, PAYWALL_STEPS, TRIAL_INTRO_STEPS } from '../../lib/onboarding.js'
import { EXPERIENCE_OPTIONS, TIME_OPTIONS, VARIETY_OPTIONS } from '../../lib/onboarding-questions.js'
import { FIRST_SESSION_OPTIONS, OFFER_PRICES, TRIAL_DAYS, offerPricing } from '../../lib/onboarding-demo.js'
import { AGE_OPTIONS } from '../../lib/ai-privacy.js'
import { physiqueOptions, physiqueChoice } from '../../lib/physique-preferences.js'
import { placesOf, resolvePlace, updatePlace } from '../../lib/places.js'
import { SPORTS } from '../../lib/sports.js'
import { BASELINE_MINUTES, preferShortFirstSession } from '../../lib/baseline.js'
import {
  INK_DARK_STEPS,
  INK_CHAPTER_LABELS,
  areasPhrase,
  inkProgress,
  numberWord,
  pageOneParts,
  pageThreeParts,
  pageTwoParts,
  planSummary,
  sportLabel,
  weekDays,
  weekLine,
  writingLines,
} from '../../lib/onboarding-ink.js'
import { HEALTH_NOTICE, InfoButton } from '../AppInformation.jsx'
import BodyAreaPicker from './BodyAreaPicker.jsx'
import EnvironmentFields from './EnvironmentFields.jsx'
import MovementFields from './MovementFields.jsx'
import ManualBaselineFields from './ManualBaselineFields.jsx'
import InkTrialIntro from './InkTrialIntro.jsx'
import { reducedMotion } from './story-kit.jsx'

const ART = ONBOARDING_ART
const DAY_NAMES = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const delay = (s) => ({ animationDelay: `${s}s` })
const firstName = (name) => name.trim().split(' ')[0]

/* ── Small pieces ─────────────────────────────────────────────────── */

function Svg({ d, size = 20, width = 2, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {[].concat(d).map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  )
}
const CHECK = 'M5 12.5l4.5 4.5L19 7.5'
const ICONS = {
  help: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6', 'M12 17h.01'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
  home: ['M4 11l8-6 8 6', 'M6 10v9h12v-9'],
  repeat: ['M17 3l3 3-3 3', 'M4 11V9a3 3 0 0 1 3-3h13', 'M7 21l-3-3 3-3', 'M20 13v2a3 3 0 0 1-3 3H4'],
}

/** Four groups of four strokes; a blue slash crosses each finished chapter. */
export function Tally({ chapter, marks }) {
  return (
    <div className="ink-tally" role="img" aria-label={chapter > 4 ? 'All four chapters done' : `Chapter ${chapter} of 4`}>
      {[1, 2, 3, 4].map((g) => (
        <div key={g} className="ink-group">
          {[0, 1, 2, 3].map((i) => (
            <i key={i} className={g < chapter || (g === chapter && i < marks) ? 'is-on' : ''} />
          ))}
          {g < chapter && <b />}
        </div>
      ))}
    </div>
  )
}
function BigGroup({ faint = false }) {
  return (
    <div className={`ink-group ink-group--lg ${faint ? 'ink-group--faint' : ''}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <b />
    </div>
  )
}
function Title({ headingRef, children, big = false, className = '', style }) {
  return (
    <h1 ref={headingRef} tabIndex={-1} className={`ink-title ${big ? 'ink-title--big' : ''} ${className}`} style={style}>
      {children}
    </h1>
  )
}
function Kicker({ children, accent = false }) {
  return <p className={`ink-kicker ${accent ? 'ink-kicker--accent' : ''}`}>{children}</p>
}
function Stage({ src, height, cover = false, children, className = '', style }) {
  return (
    <div className={`ink-stage ${className}`} style={{ height, ...style }}>
      {src && <img src={src} alt="" className={cover ? 'is-cover' : ''} />}
      {children}
    </div>
  )
}
function Option({ on, onClick, children, icon = null, ring = false, className = '' }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={`ink-opt ${on ? 'is-on' : ''} ${className}`} onClick={onClick}>
      {icon}
      {children}
      {ring && <span className="ink-ring" aria-hidden="true" />}
    </button>
  )
}
function Text({ title, sub }) {
  return (
    <span className="ink-opt-text">
      {title}
      {sub && <small>{sub}</small>}
    </span>
  )
}
function Week({ days, height = 120, missed = -1 }) {
  return (
    <div className="ink-week" aria-hidden="true">
      {days.map((on, i) => (
        <div key={i}>
          <div className={`ink-day ${i === missed ? 'ink-day--missed' : ''}`} style={{ height }}>
            {on && <i style={delay(0.2 + i * 0.08)} />}
          </div>
          <span className={on ? 'is-on' : ''}>{DAY_NAMES[i]}</span>
        </div>
      ))}
    </div>
  )
}
/** A chapter's answers as one sentence; tapping an answer opens that question. */
function Page({ parts, onEdit }) {
  return (
    <div className="ink-sheet">
      <p>
        {parts.map((part, i) =>
          typeof part === 'string' ? (
            part
          ) : (
            <a
              key={i}
              href={`#${part.step}`}
              role="button"
              className="ink-word"
              onClick={(e) => {
                e.preventDefault()
                onEdit(part.step)
              }}
            >
              {part.answer}
            </a>
          ),
        )}
      </p>
    </div>
  )
}
function PageMarks({ done, label }) {
  return (
    <div className="ink-page-marks">
      <div>
        {Array.from({ length: done }, (_, i) => (
          <BigGroup key={i} faint={i < done - 1} />
        ))}
      </div>
      <p className="ink-kicker" style={{ margin: 0 }}>
        {label}
      </p>
    </div>
  )
}

/* ── I · You ──────────────────────────────────────────────────────── */

function Hook({ headingRef }) {
  return (
    <>
      <div className="ink-head">
        <span className="ink-brand">Tally</span>
      </div>
      <Stage src={ART.welcome} height="min(300px, calc(40dvh - 90px))" style={{ marginTop: 8 }} />
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 18, fontSize: 38 }}>
        Walk in knowing exactly what to do.
      </Title>
      <p className="ink-hint" style={{ margin: '12px 0 0', fontSize: 17 }}>
        A few easy questions, then a plan written for you.
      </p>
      <div className="ink-chapters" aria-label="Four short chapters">
        {INK_CHAPTER_LABELS.map((label) => (
          <div key={label}>
            <div className="ink-group" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
            {label}
          </div>
        ))}
      </div>
    </>
  )
}

const REASON_REPLY = {
  lift: 'Every workout comes ready. You just show up.',
  time: 'Then every plan fits the time you actually have.',
  places: 'Gym or living room, it works in both.',
  consistency: 'Missed days never undo your progress here.',
}
function Reason({ headingRef, profile, set }) {
  return (
    <>
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>What brought you here?</Title>
      <div className="ink-opts" role="radiogroup" aria-label="What brought you here?">
        {REASON_OPTIONS.map(([id, label, icon]) => {
          const on = profile.onboardingReason === id
          return (
            <div key={id}>
              <Option
                on={on}
                onClick={() => set({ onboardingReason: id, onboardingBarriers: [...REASON_BARRIERS[id]] })}
                icon={
                  <span className="ink-opt-icon">
                    <Svg d={ICONS[icon]} />
                  </span>
                }
              >
                <Text title={label} />
              </Option>
              {on && <p className="ink-reply">{REASON_REPLY[id]}</p>}
            </div>
          )
        })}
      </div>
    </>
  )
}

const REASON_MOMENT = {
  lift: { art: 'goal', cover: true, title: 'Never guess what’s next.', line: 'Every session comes ready.' },
  time: { art: 'time', title: 'Short days still count.', line: 'Every plan fits the time you have.', clock: true },
  places: { art: 'location', title: 'Gym or living room.', line: 'It works in both.' },
  consistency: { art: 'rhythm', cover: true, title: 'Missed days don’t undo anything.', line: 'You just pick up again.' },
}
function ReasonMoment({ headingRef, profile }) {
  const m = REASON_MOMENT[profile.onboardingReason] || REASON_MOMENT.lift
  return (
    <>
      <Stage src={ART[m.art]} cover={m.cover} height="min(400px, 46dvh)" style={{ marginTop: 18 }}>
        {m.clock && (
          <svg className="ink-ring-clock" width="96" height="96" viewBox="0 0 104 104" aria-hidden="true">
            <circle cx="52" cy="52" r="48" fill="#FCFAF5" />
            <circle cx="52" cy="52" r="48" fill="none" stroke="#345CD6" strokeWidth="6" strokeLinecap="round" strokeDasharray="302" strokeDashoffset="75" transform="rotate(-90 52 52)" />
            <path d="M52 30v22l13 9" fill="none" stroke="#1B1C1F" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </Stage>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 26 }}>
        {m.title}
      </Title>
      <p className="ink-line ink-rise" style={delay(0.25)}>
        {m.line}
      </p>
    </>
  )
}

function About({ headingRef, name, setName, onPrimary }) {
  return (
    <>
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>What should we call you?</Title>
      <label htmlFor="ink-name" className="ink-label">
        First name
      </label>
      <input
        id="ink-name"
        className="ink-input"
        autoComplete="given-name"
        value={name}
        maxLength={60}
        placeholder="Your name"
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onPrimary()
        }}
        enterKeyHint="next"
      />
      <p className="ink-hint">Only used to say hi. Skip it if you like.</p>
    </>
  )
}

function Age({ headingRef, profile, pickAge, checkingAge }) {
  return (
    <>
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>How old are you?</Title>
      <fieldset disabled={checkingAge} style={{ border: 0, margin: 0, padding: 0 }}>
        <div className="ink-opts" role="radiogroup" aria-label="Age group">
          {AGE_OPTIONS.map(([id, label]) => (
            <Option key={id} ring on={Boolean(profile.onboardingAgeConfirmed) && profile.ageGroup === id} onClick={() => pickAge(id)}>
              <Text title={label} />
            </Option>
          ))}
        </div>
      </fieldset>
      {checkingAge && (
        <p role="status" className="ink-hint">
          Checking age range…
        </p>
      )}
      <p className="ink-hint">So your first week starts at the right pace. AI features are for adults only.</p>
    </>
  )
}

function Hello({ headingRef, name }) {
  const first = firstName(name)
  return (
    <>
      <Title headingRef={headingRef} className="ink-rise" style={{ marginTop: 48, fontSize: !first ? 56 : first.length <= 6 ? 76 : first.length <= 9 ? 60 : 46, lineHeight: 0.95 }}>
        {first ? `Hi, ${first}.` : 'Nice to meet you.'}
      </Title>
      <p className="ink-line ink-rise" style={{ ...delay(0.3), fontSize: 26, color: 'rgb(var(--ink-2))' }}>
        So, what are you after?
      </p>
      <Stage src={ART.rhythm} cover style={{ flex: 1, minHeight: 200, marginTop: 22 }} />
    </>
  )
}

function Goal({ headingRef, profile, set }) {
  const options = [
    ['Build muscle', 'Build muscle', 'muscle'],
    ['Get stronger', 'Get stronger', 'strength'],
    ...(profile.onboardingAgeConfirmed === true && profile.ageGroup === '18+' ? [['Lose weight', 'Lose weight', 'weight']] : []),
    ['General fitness', 'Feel fitter', 'goal'],
  ]
  return (
    <>
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>What do you want most?</Title>
      <div className="ink-grid" role="radiogroup" aria-label="Main goal">
        {options.map(([id, label, art]) => {
          const on = profile.goal === id
          return (
            <button key={id} type="button" role="radio" aria-checked={on} className={`ink-card ${on ? 'is-on' : ''}`} style={{ height: options.length > 3 ? 'min(200px, 24dvh)' : 'min(210px, 25dvh)' }} onClick={() => set({ goal: id })}>
              <img src={ART[art]} alt="" className={art === 'goal' ? 'is-cover' : ''} />
              <span>{label}</span>
              {on && (
                <span className="ink-check">
                  <Svg d={CHECK} size={15} width={3} />
                </span>
              )}
            </button>
          )
        })}
      </div>
    </>
  )
}

const GOAL_MOMENT = {
  'Get stronger': { art: 'strength', title: 'Stronger, for real life.', chips: ['Shopping in one trip', 'Stairs feel easy', 'Standing taller'] },
  'Build muscle': { art: 'muscle', title: 'Muscle you can see.', chips: ['Clothes fit better', 'Stronger every month', 'Standing taller'] },
  'Lose weight': { art: 'weight', title: 'Lighter, and stronger too.', chips: ['More energy', 'Clothes fit better', 'Moving feels easier'] },
  'General fitness': { art: 'goal', title: 'Fitter, for everyday life.', chips: ['More energy', 'Stairs feel easy', 'Moving feels good'] },
}
function GoalMoment({ headingRef, profile }) {
  const m = GOAL_MOMENT[profile.goal] || GOAL_MOMENT['General fitness']
  return (
    <>
      <Stage src={ART[m.art]} cover={m.art === 'goal'} height="min(440px, 50dvh)" style={{ marginTop: 18 }}>
        <span className="ink-chip" style={{ left: 14, top: 36, ...delay(0.5) }}>{m.chips[0]}</span>
        <span className="ink-chip" style={{ right: 14, top: '45%', ...delay(0.8) }}>{m.chips[1]}</span>
        <span className="ink-chip ink-chip--ink" style={{ left: 14, bottom: 48, ...delay(1.1) }}>{m.chips[2]}</span>
      </Stage>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 24 }}>
        {m.title}
      </Title>
      <p className="ink-line ink-rise" style={delay(0.3)}>
        But there’s more than one way to get there…
      </p>
    </>
  )
}

function Physique({ headingRef, profile, set, choose }) {
  const value = physiqueChoice(profile)
  return (
    <>
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>Which look are you after?</Title>
      <div className="ink-grid ink-grid--3 ink-looks" role="radiogroup" aria-label="Look">
        {physiqueOptions(profile.goal, profile.ageGroup).map((o) => {
          const on = value === o.id
          return (
            <button key={o.id} type="button" role="radio" aria-checked={on} className={`ink-card ${on ? 'is-on' : ''}`} onClick={() => set({ idealPhysique: { goal: profile.goal, id: o.id } })}>
              <img src={ART[o.scene]} alt="" width="256" height="512" />
              <span className="ink-look-label">{o.label}</span>
              {on && (
                <span className="ink-check">
                  <Svg d={CHECK} size={14} width={3} />
                </span>
              )}
            </button>
          )
        })}
      </div>
      <button type="button" className="ink-link" style={{ marginTop: 8 }} onClick={() => choose({ idealPhysique: null })}>
        Not sure yet
      </button>
    </>
  )
}

function Experience({ headingRef, profile, set }) {
  return (
    <>
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>How much have you lifted before?</Title>
      <div className="ink-opts" role="radiogroup" aria-label="Experience">
        {EXPERIENCE_OPTIONS.map(([id, sub], i) => (
          <Option
            key={id}
            on={profile.experience === id}
            onClick={() => set({ experience: id })}
            className="ink-opt--tall"
            icon={
              <span style={{ display: 'flex', gap: 5, width: 40, justifyContent: 'center' }} aria-hidden="true">
                {Array.from({ length: i + 1 }, (_, k) => (
                  <i key={k} style={{ width: 4, height: 30, borderRadius: 2, background: 'currentColor' }} />
                ))}
              </span>
            }
          >
            <Text title={id} sub={sub} />
          </Option>
        ))}
      </div>
    </>
  )
}

function ExperienceMoment({ headingRef, profile }) {
  const fresh = profile.experience === 'Starting out' || !profile.experience
  // Where they are on the path today.
  const here = fresh ? 0 : 1
  return (
    <>
      <Stage src={ART.experience} height="min(280px, 32dvh)" style={{ marginTop: 18 }} />
      <div className="ink-path" role="img" aria-label="From learning the moves to getting strong">
        <svg width="100%" height="70" viewBox="0 0 342 70" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <path d="M20 58 C 90 58, 110 34, 171 34 S 260 12, 322 12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 9" />
        </svg>
        {[
          { left: '3%', top: 50 },
          { left: 'calc(50% - 8px)', top: 26 },
          { right: '3%', top: 4 },
        ].map((spot, i) => (
          <span key={i} className="ink-dot" style={{ ...spot, ...delay(i * 0.4), ...(i === here ? { background: 'rgb(var(--accent))' } : {}) }} />
        ))}
        <div className="ink-path-labels">
          {['Learn the moves', 'Feel at home', 'Get strong'].map((label, i) => (
            <span key={label} style={{ textAlign: ['left', 'center', 'right'][i], ...(i === here ? { color: 'rgb(var(--accent-ink))' } : {}) }}>
              {label}
            </span>
          ))}
        </div>
      </div>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 14 }}>
        {fresh ? 'Everyone starts somewhere.' : 'You know the basics. Good.'}
      </Title>
      <p className="ink-line ink-rise" style={delay(0.3)}>
        {fresh ? 'You’ll never feel lost in there.' : 'Now it gets interesting.'}
      </p>
    </>
  )
}

/* ── Openers and pages ────────────────────────────────────────────── */

const OPENERS = {
  'chapter-two': ['II', 'Chapter two', 'Your week', 'When, how long, and where.'],
  'chapter-three': ['III', 'Chapter three', 'Your body', 'So every move feels right.'],
  'chapter-four': ['IV', 'The last chapter', 'Your plan', 'Written from everything you told us.'],
}
function Opener({ headingRef, step }) {
  const [numeral, kicker, title, line] = OPENERS[step]
  return (
    <div className="ink-opener">
      <span className="ink-numeral ink-rise" aria-hidden="true">
        {numeral}
      </span>
      <p className="ink-kicker ink-rise" style={{ marginTop: 24, ...delay(0.15) }}>
        {kicker}
      </p>
      <Title headingRef={headingRef} className="ink-rise" style={{ fontSize: 50, ...delay(0.25) }}>
        {title}
      </Title>
      <p className="ink-line ink-rise" style={{ color: 'rgb(var(--ink-2))', fontSize: 22, ...delay(0.4) }}>
        {line}
      </p>
    </div>
  )
}
function PageScreen({ headingRef, step, profile, goalMode, weeklyGoal, goTo }) {
  const done = { 'page-one': 1, 'page-two': 2, 'page-three': 3 }[step]
  const label = ['Chapter one, done', 'Chapter two, done', 'Chapter three, done'][done - 1]
  const parts =
    step === 'page-one' ? pageOneParts(profile) : step === 'page-two' ? pageTwoParts(profile, { goalMode, weeklyGoal }) : pageThreeParts(profile)
  return (
    <>
      <h1 ref={headingRef} tabIndex={-1} className="sr-only">
        {label}
      </h1>
      <PageMarks done={done} label={label} />
      <Page parts={parts} onEdit={goTo} />
    </>
  )
}

/* ── II · Your week ───────────────────────────────────────────────── */

const OFTEN_WORDS = { 2: 'Twice', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six' }
function Rhythm({ headingRef, goalMode, weeklyGoal, setGoalMode, setWeeklyGoal }) {
  const free = goalMode !== 'target'
  const n = free ? 3 : weeklyGoal
  const first = Array.from({ length: Math.min(n, 4) }, (_, i) => i)
  const second = Array.from({ length: Math.max(0, n - 5) }, (_, i) => i)
  return (
    <>
      <Kicker>Your week</Kicker>
      <Title headingRef={headingRef}>How often can you train?</Title>
      <div className="ink-often" aria-hidden="true">
        <div className="ink-often-marks" key={free ? 'free' : n}>
          <div className="ink-often-group">
            {first.map((i) => (
              <i key={i} className={free ? 'is-faint' : ''} style={delay(i * 0.08)} />
            ))}
            {n >= 5 && !free && <b />}
          </div>
          {second.length > 0 && !free && (
            <div className="ink-often-group">
              {second.map((i) => (
                <i key={i} style={delay(0.7)} />
              ))}
            </div>
          )}
        </div>
        <p>{free ? 'Whatever the week allows' : n === 1 ? 'Once a week' : n === 2 ? 'Twice a week' : n >= 7 ? 'Every day' : `${OFTEN_WORDS[n]} days a week`}</p>
      </div>
      <div className="ink-grid ink-grid--3" role="radiogroup" aria-label="Days a week" style={{ marginTop: 16 }}>
        {[2, 3, 4, 5, 6].map((v) => {
          const on = !free && weeklyGoal === v
          return (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={on}
              className={`ink-pill ${on ? 'is-on' : ''}`}
              style={{ justifyContent: 'center' }}
              onClick={() => {
                setGoalMode('target')
                setWeeklyGoal(v)
              }}
            >
              {OFTEN_WORDS[v]}
            </button>
          )
        })}
        <button type="button" role="radio" aria-checked={free} className={`ink-pill ${free ? 'is-on' : ''}`} style={{ justifyContent: 'center' }} onClick={() => setGoalMode('flexible')}>
          It varies
        </button>
      </div>
    </>
  )
}

function RhythmMoment({ headingRef, goalMode, weeklyGoal }) {
  const target = goalMode === 'target'
  return (
    <>
      <div className="ink-sheet" style={{ marginTop: 22, padding: '22px 18px' }}>
        <Week days={target ? weekDays(weeklyGoal) : weekDays(0)} height="min(200px, 24dvh)" />
      </div>
      <Title headingRef={headingRef} className="ink-rise" style={{ marginTop: 26 }}>
        {!target ? 'Any day you train counts.' : weeklyGoal >= 7 ? 'Every day, done well.' : weeklyGoal === 1 ? 'One good day beats seven tired ones.' : `${OFTEN_WORDS[weeklyGoal] === 'Twice' ? 'Two' : OFTEN_WORDS[weeklyGoal]} good days beat seven tired ones.`}
      </Title>
      <p className="ink-line ink-rise" style={delay(0.3)}>
        But how long is a good day?
      </p>
    </>
  )
}

function Time({ headingRef, profile, set }) {
  const value = profile.flexibleTime ? 'flexible' : profile.minutes
  const LABEL = { 15: 'A quick one', 30: 'Half an hour', 45: 'Most of an hour', 60: 'A full hour' }
  return (
    <>
      <Kicker>Your week</Kicker>
      <Title headingRef={headingRef}>How long do you usually have?</Title>
      <div className="ink-opts" role="radiogroup" aria-label="Session length">
        {TIME_OPTIONS.map((m) => {
          const on = value === m
          const deg = (m / 60) * 360
          return (
            <Option
              key={m}
              on={on}
              onClick={() => set({ minutes: m, flexibleTime: false })}
              icon={
                <span
                  aria-hidden="true"
                  style={{ width: 32, height: 32, flex: 'none', borderRadius: 16, border: '2px solid currentColor', boxSizing: 'border-box', background: `conic-gradient(currentColor 0deg ${deg}deg, transparent ${deg}deg 360deg)` }}
                />
              }
            >
              <Text title={LABEL[m] || `${m} minutes`} />
              <small style={{ fontSize: 14, fontWeight: 600, opacity: 0.7 }}>{m} min</small>
            </Option>
          )
        })}
        <Option on={value === 'flexible'} onClick={() => set({ flexibleTime: true })} icon={<span className="ink-opt-icon"><Svg d={ICONS.clock} /></span>}>
          <Text title="It varies" />
        </Option>
      </div>
      <p className="ink-hint">You can change this any day.</p>
    </>
  )
}

const TIME_TITLE = {
  15: 'Fifteen minutes is enough.',
  30: 'Half an hour is plenty.',
  45: 'Forty-five minutes, well spent.',
  60: 'A full hour, fully used.',
}
function TimeMoment({ headingRef, profile }) {
  const share = profile.flexibleTime ? 0.75 : Math.min(1, (profile.minutes || 30) / 60)
  return (
    <>
      <div style={{ position: 'relative', width: 'min(290px, 34dvh)', aspectRatio: '1', margin: '40px auto 0' }}>
        <svg width="100%" height="100%" viewBox="0 0 300 300" aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
          <circle cx="150" cy="150" r="130" fill="none" stroke="#2A2B30" strokeWidth="16" />
          <circle cx="150" cy="150" r="130" fill="none" stroke="#7AA2FF" strokeWidth="16" strokeLinecap="round" strokeDasharray="817" strokeDashoffset={817 * (1 - share)} transform="rotate(-90 150 150)" style={{ animation: 'ink-arc 1.6s .2s cubic-bezier(.2,.7,.2,1) both' }} />
        </svg>
        <div className="ink-stage" style={{ position: 'absolute', inset: '11%', borderRadius: '50%', background: '#F4F1EA' }}>
          <img src={ART.goal} alt="" className="is-cover" />
        </div>
      </div>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 40 }}>
        {profile.flexibleTime ? 'Any amount of time works.' : TIME_TITLE[profile.minutes] || 'Every minute counts.'}
      </Title>
      <p className="ink-line ink-rise" style={delay(0.3)}>
        Now, where will you spend it?
      </p>
    </>
  )
}

const PLACE_DETAIL = { gym: 'Machines, bars, the lot', home: 'Whatever you have, even nothing', 'on-the-go': 'No kit needed' }
function Location({ headingRef, profile, set }) {
  return (
    <>
      <Kicker>Your week</Kicker>
      <Title headingRef={headingRef}>Where will you train?</Title>
      <Stage src={ART.location} height="min(190px, 22dvh)" style={{ marginTop: 18 }} />
      <div className="ink-opts" role="radiogroup" aria-label="Usual place" style={{ marginTop: 14 }}>
        {placesOf(profile).map((place) => (
          <Option key={place.id} ring on={profile.location === place.id} onClick={() => set({ location: place.id, ...(place.id === 'home' ? { hasHomeSetup: true } : {}) })}>
            <Text title={place.name} sub={PLACE_DETAIL[place.id] || PLACE_DETAIL[place.base]} />
          </Option>
        ))}
      </div>
    </>
  )
}

function Home({ headingRef, profile, set }) {
  return (
    <>
      <Kicker>Your week</Kicker>
      <Title headingRef={headingRef}>Train at home too?</Title>
      <Stage src={ART.review} height="min(230px, 28dvh)" style={{ marginTop: 18 }} />
      <div className="ink-opts" role="radiogroup" aria-label="Home training" style={{ marginTop: 14 }}>
        <Option ring on={Boolean(profile.hasHomeSetup)} onClick={() => set({ hasHomeSetup: true })}>
          <Text title="Yes, sometimes" />
        </Option>
        <Option ring on={!profile.hasHomeSetup} onClick={() => set({ hasHomeSetup: false })}>
          <Text title="Not for now" />
        </Option>
      </div>
    </>
  )
}

function Environment({ headingRef, step, profile, setP, state, setEnvironmentValid }) {
  return (
    <>
      <Kicker>Your week</Kicker>
      <Title headingRef={headingRef}>{step === 'equipment' ? 'What’s at home?' : 'Which dumbbells?'}</Title>
      {step === 'home-loads' && <p className="ink-hint">Weight of one dumbbell. Leave it empty if you’re not sure.</p>}
      <div style={{ marginTop: 18 }}>
        <EnvironmentFields
          place={resolvePlace(profile, 'home')}
          compact
          variant="icons"
          section={step === 'equipment' ? 'equipment' : 'loads'}
          onChange={(patch) => setP((prev) => updatePlace(prev, 'home', patch))}
          unit={state.settings.weightUnit}
          onValidityChange={setEnvironmentValid}
        />
      </div>
    </>
  )
}

function Movement({ headingRef, profile, set }) {
  return (
    <>
      <Kicker>Your week</Kicker>
      <Title headingRef={headingRef}>What works in your space?</Title>
      <div style={{ marginTop: 18 }}>
        <MovementFields value={profile.onTheGo} onChange={(onTheGo) => set({ onTheGo })} />
      </div>
    </>
  )
}

function PlaceMoment({ headingRef, profile }) {
  const home = profile.hasHomeSetup || profile.location === 'home'
  const both = home && profile.location !== 'home'
  const away = resolvePlace(profile, profile.location)?.name || 'At the gym'
  return (
    <>
      <div style={{ position: 'relative', height: 'min(410px, 48dvh)', marginTop: 22 }}>
        {both ? (
          <>
            <div className="ink-polaroid ink-rise" style={{ left: 0, top: 6, rotate: '-5deg', width: '58%' }}>
              <Stage src={ART.location} cover />
              <b>Monday</b>
              <small>{away}</small>
            </div>
            <div className="ink-polaroid ink-rise" style={{ right: 0, top: '30%', rotate: '4deg', width: '58%', ...delay(0.25) }}>
              <Stage src={ART.review} cover />
              <b>Thursday</b>
              <small style={{ color: 'rgb(var(--accent-ink))' }}>In the living room</small>
            </div>
          </>
        ) : (
          <div className="ink-polaroid ink-rise" style={{ left: '50%', top: 10, width: '72%', translate: '-50% 0', rotate: '-3deg' }}>
            <Stage src={home ? ART.review : ART.location} cover style={{ height: 'min(260px, 28dvh)' }} />
            <b>Any day</b>
            <small>{home ? 'In your living room' : away}</small>
          </div>
        )}
      </div>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 14, ...delay(0.4) }}>
        {both ? 'Wherever you are, it fits.' : home ? 'Your living room is enough.' : 'Walk in, know what to do.'}
      </Title>
    </>
  )
}

const SLOTS = [
  ['morning', 'Morning', 24, 38],
  ['midday', 'Midday', 60, 14],
  ['evening', 'Evening', 96, 38],
  ['varies', 'It changes', 60, 62],
]
function When({ headingRef, profile, set }) {
  return (
    <>
      <Kicker>Your week</Kicker>
      <Title headingRef={headingRef}>When do you like to train?</Title>
      <div className="ink-sun" role="radiogroup" aria-label="Time of day">
        {SLOTS.map(([id, label, cx, cy]) => {
          const on = profile.trainingTime === id
          return (
            <button key={id} type="button" role="radio" aria-checked={on} className={on ? 'is-on' : ''} onClick={() => set({ trainingTime: id })}>
              <svg width="120" height="70" viewBox="0 0 120 70" fill="none" aria-hidden="true">
                <path d="M8 64 A 52 52 0 0 1 112 64" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="3 6" strokeLinecap="round" />
                <line x1="2" y1="64" x2="118" y2="64" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
                <circle cx={cx} cy={cy} r="11" fill={id === 'varies' ? 'currentColor' : on ? '#7AA2FF' : '#345CD6'} fillOpacity={id === 'varies' ? 0.5 : 1} />
              </svg>
              {label}
            </button>
          )
        })}
      </div>
      <p className="ink-hint">So your plan fits your day.</p>
    </>
  )
}

function BusyMoment({ headingRef, goalMode, weeklyGoal }) {
  const days = weekDays(goalMode === 'target' ? Math.max(3, weeklyGoal) : 3)
  const missed = days.findIndex((on, i) => on && i > 0)
  return (
    <>
      <div style={{ marginTop: 'min(60px, 6dvh)' }}>
        <svg width="100%" height="56" viewBox="0 0 342 60" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <path d="M24 44 C 60 4, 100 4, 122 30 S 190 60, 220 30 S 290 4, 318 40" stroke="#7AA2FF" strokeWidth="4" strokeLinecap="round" />
        </svg>
        <Week days={days.map((on, i) => on && i !== missed)} missed={missed} height="min(128px, 16dvh)" />
      </div>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 30 }}>
        Some weeks fall apart.
      </Title>
      <p className="ink-line ink-rise" style={{ fontSize: 32, ...delay(0.25) }}>
        Your plan doesn’t.
      </p>
      <p className="ink-hint ink-rise" style={{ marginLeft: 0, fontSize: 17, ...delay(0.4) }}>
        Miss a day and just pick up again. Nothing to catch up on.
      </p>
    </>
  )
}

/* ── III · Your body ──────────────────────────────────────────────── */

function Comfort({ headingRef, profile, set }) {
  return (
    <>
      <Kicker>Your body</Kicker>
      <Title headingRef={headingRef}>Anything that needs a little care?</Title>
      <BodyAreaPicker value={profile.avoidMuscles} onChange={(avoidMuscles) => set({ avoidMuscles })} label="Areas to go easy on" />
    </>
  )
}

function ComfortMoment({ headingRef, profile }) {
  return (
    <>
      <Stage src={ART.neutral} height="min(420px, 48dvh)" style={{ marginTop: 18 }}>
        <span className="ink-chip ink-chip--ink" style={{ right: 14, top: '55%', ...delay(0.5) }}>
          Easy on {areasPhrase(profile.avoidMuscles)}
        </span>
      </Stage>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 26 }}>
        Kind to your {areasPhrase(profile.avoidMuscles)}.
      </Title>
      <p className="ink-line ink-rise" style={delay(0.3)}>
        Every session, from the first one.
      </p>
    </>
  )
}

function Sports({ headingRef, profile, set }) {
  const yes = Boolean(profile.wantsSport || profile.sports.length)
  return (
    <>
      <Kicker>Your body</Kicker>
      <Title headingRef={headingRef}>Do you play a sport?</Title>
      <div className="ink-grid" role="radiogroup" aria-label="Sport">
        {[
          [true, 'Yes, I do', 'priority'],
          [false, 'Not really', 'physique-balanced'],
        ].map(([id, label, art]) => {
          const on = yes === id
          return (
            <button key={label} type="button" role="radio" aria-checked={on} className={`ink-card ${on ? 'is-on' : ''}`} style={{ height: 'min(360px, 42dvh)' }} onClick={() => set({ wantsSport: id, sports: id ? profile.sports : [] })}>
              <img src={ART[art]} alt="" />
              <span>{label}</span>
              {on && (
                <span className="ink-check">
                  <Svg d={CHECK} size={15} width={3} />
                </span>
              )}
            </button>
          )
        })}
      </div>
    </>
  )
}

function SportChoice({ headingRef, profile, set }) {
  const [search, setSearch] = useState('')
  const [all, setAll] = useState(false)
  const q = search.trim().toLowerCase()
  const toggle = (id) => set({ sports: profile.sports.includes(id) ? profile.sports.filter((s) => s !== id) : [...profile.sports, id] })
  const shown = SPORTS.filter((s, i) => (q ? s.name.toLowerCase().includes(q) : all || i < 10 || profile.sports.includes(s.id)))
  return (
    <>
      <Kicker>Your body</Kicker>
      <Title headingRef={headingRef}>Which ones?</Title>
      <input type="search" className="input" style={{ marginTop: 18 }} aria-label="Find a sport" placeholder="Find a sport" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="ink-pills" role="group" aria-label="Sports" style={{ marginTop: 14 }}>
        {shown.map((s) => {
          const on = profile.sports.includes(s.id)
          return (
            <button key={s.id} type="button" aria-pressed={on} className={`ink-pill ${on ? 'is-on' : ''}`} onClick={() => toggle(s.id)}>
              {on && <Svg d={CHECK} size={15} width={3} />}
              {s.name}
            </button>
          )
        })}
      </div>
      {!q && (
        <button type="button" className="ink-link" onClick={() => setAll(!all)}>
          {all ? 'Fewer sports' : 'More sports'}
        </button>
      )}
      {q && !shown.length && <p className="ink-hint">No match. Try another name.</p>}
    </>
  )
}

function Priority({ headingRef, profile, set }) {
  const sport = sportLabel(profile) || 'My sport'
  return (
    <>
      <Kicker>Your body</Kicker>
      <Title headingRef={headingRef}>What comes first?</Title>
      <div className="ink-opts" role="radiogroup" aria-label="Priority">
        {[
          ['goal', profile.goal === 'General fitness' ? 'Feeling fitter' : profile.goal],
          ['balanced', 'Both equally'],
          ['sport', sport],
        ].map(([id, label]) => (
          <Option key={id} ring on={profile.sportPriority === id} onClick={() => set({ sportPriority: id })}>
            <Text title={label} />
          </Option>
        ))}
      </div>
    </>
  )
}

function SportMoment({ headingRef, profile }) {
  const sport = sportLabel(profile)
  return (
    <>
      <Stage src={ART.priority} height="min(440px, 50dvh)" style={{ marginTop: 18 }} />
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 24 }}>
        {sport ? `Stronger for ${sport.toLowerCase()}, too.` : 'Stronger for your sport, too.'}
      </Title>
      <p className="ink-line ink-rise" style={delay(0.3)}>
        Fresh legs on game day.
      </p>
    </>
  )
}

const VARIETY_SHAPES = [
  ['sq', 'sq', 'sq'],
  ['sq', 'sq', 'ci'],
  ['sq', 'ci', 'di'],
]
function Variety({ headingRef, profile, set }) {
  return (
    <>
      <Kicker>Your body</Kicker>
      <Title headingRef={headingRef}>Same moves, or new ones?</Title>
      <div className="ink-opts" role="radiogroup" aria-label="Variety">
        {VARIETY_OPTIONS.map(([id, title, sub], i) => (
          <Option
            key={id}
            on={profile.variety === id}
            onClick={() => set({ variety: id })}
            icon={
              <span style={{ display: 'flex', gap: 5, flex: 'none' }} aria-hidden="true">
                {VARIETY_SHAPES[i].map((shape, k) => (
                  <i
                    key={k}
                    style={{
                      width: 15,
                      height: 15,
                      borderRadius: shape === 'ci' ? '50%' : shape === 'di' ? 3 : 4,
                      transform: shape === 'di' ? 'rotate(45deg)' : undefined,
                      background: shape === 'sq' ? 'currentColor' : 'rgb(var(--accent))',
                    }}
                  />
                ))}
              </span>
            }
          >
            <Text title={title} sub={sub} />
          </Option>
        ))}
      </div>
    </>
  )
}

function VarietyMoment({ headingRef, profile }) {
  const familiar = profile.variety === 'familiar'
  return (
    <>
      <div style={{ position: 'relative', height: 'min(330px, 38dvh)', marginTop: 40 }}>
        <div className="ink-stage ink-rise" style={{ position: 'absolute', left: '9%', top: '18%', width: '36%', height: '66%', rotate: '-7deg' }}>
          <img src={ART.location} alt="" className="is-cover" />
        </div>
        <div className="ink-stage ink-rise" style={{ position: 'absolute', right: '9%', top: '18%', width: '36%', height: '66%', rotate: '7deg', ...delay(0.15) }}>
          <img src={ART.review} alt="" className="is-cover" />
        </div>
        <div className="ink-stage ink-rise" style={{ position: 'absolute', left: '22%', top: 0, width: '56%', height: '88%', background: '#F4F1EA', border: '3px solid #1B1C1F', boxShadow: '0 18px 40px rgb(0 0 0 / .45)', ...delay(0.3) }}>
          <img src={ART.priority} alt="" />
          <span className="ink-chip" style={{ left: 12, bottom: 12, background: '#7AA2FF', fontSize: 13, ...delay(0.8) }}>
            {familiar ? 'Old favourite' : 'Something new'}
          </span>
        </div>
      </div>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 36, ...delay(0.4) }}>
        {familiar ? 'Familiar moves, done well.' : 'Never bored. Never lost.'}
      </Title>
      <p className="ink-line ink-rise" style={delay(0.6)}>
        {familiar ? 'Getting better at them is the fun part.' : 'A fresh twist now and then.'}
      </p>
    </>
  )
}

/* ── IV · Your plan ───────────────────────────────────────────────── */

function Writing({ headingRef, profile, goalMode, weeklyGoal, onNext }) {
  const lines = writingLines(profile, { goalMode, weeklyGoal })
  useEffect(() => {
    const timer = setTimeout(onNext, reducedMotion() ? 1200 : 3600)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'min(70px, 8dvh)', color: '#F4F1EA' }} role="img" aria-label="Writing your plan">
        <div className="ink-group ink-group--lg" style={{ width: 120, height: 110 }}>
          {[0, 1, 2, 3].map((i) => (
            <i key={i} style={{ width: 12, borderRadius: 6, transformOrigin: 'top', animation: `ink-draw .35s ${0.1 + i * 0.5}s ease-out both` }} />
          ))}
          <b style={{ width: 164, height: 12, borderRadius: 6, background: '#7AA2FF', animationDelay: '2.1s' }} />
        </div>
      </div>
      <Title headingRef={headingRef} style={{ marginTop: 50, textAlign: 'center' }}>
        Writing your plan…
      </Title>
      <div className="ink-writing">
        {lines.map((text, i) => (
          <div key={text}>
            <span className="ink-tick" style={delay(0.9 + i * 0.55)}>
              <Svg d={CHECK} size={14} width={3.4} />
            </span>
            <span style={delay(0.3 + i * 0.55)}>{text}</span>
          </div>
        ))}
      </div>
    </>
  )
}

function PlanReady({ headingRef, profile, goalMode, weeklyGoal }) {
  return (
    <>
      <Stage src={ART.welcome} cover height="min(290px, 33dvh)" style={{ marginTop: 18 }} />
      <Kicker accent>Your plan is ready</Kicker>
      <Title headingRef={headingRef} big>
        Your week, sorted.
      </Title>
      <div style={{ marginTop: 18 }}>
        <Week days={weekDays(goalMode === 'target' ? weeklyGoal : 0)} height={52} />
      </div>
      <p className="ink-line ink-rise" style={{ color: 'rgb(var(--ink-2))', fontSize: 22, ...delay(0.6) }}>
        {weekLine(profile, { goalMode, weeklyGoal })}
      </p>
    </>
  )
}

function Handled({ headingRef }) {
  return (
    <>
      <p className="ink-kicker" style={{ marginTop: 'min(56px, 6dvh)', color: '#8D8A83' }}>
        Off your mind
      </p>
      <div className="ink-handled">
        {['What to do', 'How heavy', 'How long', 'What comes next'].map((t, i) => (
          <span key={t} style={delay(0.2 + i * 0.3)}>
            {t}
          </span>
        ))}
      </div>
      <Title headingRef={headingRef} className="ink-rise" style={{ marginTop: 52, fontSize: 50, ...delay(1.6) }}>
        You just show up.
      </Title>
    </>
  )
}

function logGroups(n) {
  const groups = []
  for (let left = n; left > 0; left -= 5) {
    const k = Math.min(left, 5)
    groups.push({ done: k === 5, marks: Math.min(k, 4) })
  }
  return groups
}
function LearnsMoment({ headingRef, goalMode, weeklyGoal }) {
  const perWeek = goalMode === 'target' ? weeklyGoal : 3
  const pages = [
    ['Week one', perWeek, false],
    ['A month in', perWeek * 4, false],
    ['Three months in', Math.min(perWeek * 13, 40), true],
  ]
  return (
    <>
      <div className="ink-log" role="img" aria-label="Your log filling up over three months">
        {pages.map(([label, n, hero], i) => (
          <div key={label} className={hero ? 'is-hero' : ''} style={delay(0.15 + i * 0.25)}>
            <p>{label}</p>
            <div className="ink-log-marks">
              {logGroups(n).map((g, k) => (
                <div key={k} className="ink-group">
                  {Array.from({ length: g.marks }, (_, m) => (
                    <i key={m} />
                  ))}
                  {g.done && <b style={hero ? { background: '#7AA2FF' } : undefined} />}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 24, ...delay(0.9) }}>
        It gets to know you.
      </Title>
      <p className="ink-line ink-rise" style={delay(1.1)}>
        Want to see where that leads?
      </p>
    </>
  )
}

function Projection({ headingRef, name }) {
  const first = firstName(name)
  return (
    <>
      <Title headingRef={headingRef} style={{ marginTop: 26 }}>
        {first ? `Here’s where this goes, ${first}.` : 'Here’s where this goes.'}
      </Title>
      <div className="ink-projection" style={{ height: 'min(390px, 46dvh)' }} role="img" aria-label="Today, a month in, and three months in, getting stronger">
        <div className="ink-projection-cols">
          {[
            [ART.neutral, 'Starting point', 0, ''],
            [ART.goal, 'Moves feel natural', 0.12, ''],
            [ART.strength, 'Noticeably stronger', 0.24, 'is-ink'],
          ].map(([src, label, lift, tone], i) => (
            <div key={label} style={{ paddingBottom: `${lift * 200}px` }}>
              <span className={`ink-projection-chip ${tone}`} style={delay(0.6 + i * 0.35)}>
                {label}
              </span>
              <img src={src} alt="" className={i === 1 ? 'is-cover' : ''} />
            </div>
          ))}
        </div>
        <div className="ink-projection-foot">
          <span>Today</span>
          <span>A month in</span>
          <span style={{ color: '#2848AA' }}>Three months in</span>
        </div>
      </div>
      <p className="ink-hint" style={{ marginLeft: 0, fontSize: 14 }}>
        Everyone’s pace is different. Showing up is what counts.
      </p>
    </>
  )
}

const PLEDGE_HINT = { now: 'Start as soon as we finish', later: 'It’ll be ready for you', unsure: 'Pick a time from your plan' }
const PLEDGE_ICON = { now: 'M13 3L4 14h7l-1 7 9-11h-7z', later: ICONS.clock, unsure: 'M4 7h16M4 12h16M4 17h10' }
function Pledge({ headingRef, profile, set }) {
  const when = FIRST_SESSION_OPTIONS.some(([id]) => id === profile.firstSession) ? profile.firstSession : null
  return (
    <>
      <Kicker>Your plan</Kicker>
      <Title headingRef={headingRef}>When’s your first workout?</Title>
      <p className="ink-hint" style={{ marginLeft: 0 }}>
        People who pick a time are far more likely to show up.
      </p>
      <div className="ink-opts" role="radiogroup" aria-label="First workout">
        {FIRST_SESSION_OPTIONS.map(([id, label]) => (
          <Option key={id} on={when === id} onClick={() => set({ firstSession: id })} icon={<span className="ink-opt-icon"><Svg d={PLEDGE_ICON[id]} /></span>}>
            <Text title={label} sub={PLEDGE_HINT[id]} />
          </Option>
        ))}
      </div>
    </>
  )
}

const SIGN_WHEN = { now: 'my first workout is right now', later: 'my first workout is later today', unsure: 'I’ll pick my first workout soon' }
const SIGN_HOLD_MS = 1200
function Sign({ headingRef, profile, name, goalMode, weeklyGoal, set, onNext }) {
  const [holding, setHolding] = useState(false)
  const [sealed, setSealed] = useState(false)
  const holdTimer = useRef(null)
  const nextTimer = useRef(null)
  const didSign = useRef(false)
  const advance = useRef(onNext)
  useEffect(() => { advance.current = onNext }, [onNext])
  const signature = name.trim().replace(/\s+/g, ' ') || 'Me'
  const goal = { 'Build muscle': 'build muscle', 'Get stronger': 'get stronger', 'Lose weight': 'lose weight', 'General fitness': 'feel fitter' }[profile.goal] || 'feel fitter'
  const often = goalMode === 'target' ? `${numberWord(weeklyGoal)} ${{ morning: 'mornings', midday: 'lunchtimes', evening: 'evenings' }[profile.trainingTime] || 'days'} a week` : 'whenever I’m free'
  const seal = () => {
    if (didSign.current) return
    didSign.current = true
    clearTimeout(holdTimer.current)
    holdTimer.current = null
    setHolding(false)
    setSealed(true)
    set({ commitment: 'very', firstSession: profile.firstSession || 'later' })
    navigator.vibrate?.(30)
    nextTimer.current = setTimeout(() => advance.current(), reducedMotion() ? 400 : 1500)
  }
  const start = () => {
    if (didSign.current || holdTimer.current !== null) return
    setHolding(true)
    holdTimer.current = setTimeout(seal, SIGN_HOLD_MS)
  }
  const stop = () => {
    if (didSign.current) return
    clearTimeout(holdTimer.current)
    holdTimer.current = null
    setHolding(false)
  }
  useEffect(() => () => {
    clearTimeout(holdTimer.current)
    clearTimeout(nextTimer.current)
  }, [])
  return (
    <>
      <Title headingRef={headingRef} style={{ marginTop: 26 }}>
        Sign your first page.
      </Title>
      <div className="ink-sign-card">
        <p className="ink-kicker" style={{ margin: 0 }}>
          My plan
        </p>
        <p>
          I’ll train {often} to {goal}, and {SIGN_WHEN[profile.firstSession] || SIGN_WHEN.later}.
        </p>
        <div className="ink-sign-line">
          <span
            className={`ink-signature-box ${sealed ? 'is-sealed' : holding ? 'is-writing' : ''}`}
            dir="auto"
            style={{ '--sign-time': `${SIGN_HOLD_MS}ms` }}
          >
            <span className="ink-signature" aria-hidden={!sealed}>{signature}</span>
            <span className="ink-signature-nib" aria-hidden="true" />
          </span>
          <small>Today</small>
        </div>
      </div>
      <div style={{ flex: 1 }} />
      <button
        type="button"
        className={`ink-hold ${holding ? 'is-holding' : ''} ${sealed ? 'is-sealed' : ''}`}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return
          e.currentTarget.setPointerCapture?.(e.pointerId)
          start()
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onBlur={stop}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault()
            start()
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault()
            stop()
          }
        }}
        onClick={(e) => {
          // Assistive technology activates without a press: sign at once.
          if (e.detail === 0 && holdTimer.current === null) seal()
        }}
        aria-label={sealed ? 'Signed' : 'Press and hold to sign'}
      >
        <span>
          <Svg d={sealed ? CHECK : ['M3 21c3-1 5-4 7-7l7-7 3 3-7 7c-3 2-6 4-7 7', 'M14 6l4 4']} />
          {sealed ? 'Signed' : holding ? 'Keep holding…' : 'Hold to sign'}
        </span>
      </button>
      <p className="ink-hint" style={{ textAlign: 'center', marginTop: 10 }}>
        {sealed ? 'Nice. That’s a promise to yourself.' : 'It’s you vs. you.'}
      </p>
    </>
  )
}

function Signed({ headingRef, name }) {
  const first = firstName(name)
  return (
    <div className="ink-opener">
      <div className="ink-signed" role="img" aria-label="All four chapters done">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="ink-group ink-group--lg">
            <i />
            <i />
            <i />
            <i />
            <b style={{ background: '#7AA2FF', animationDelay: `${0.2 + i * 0.3}s` }} />
          </div>
        ))}
      </div>
      <Title headingRef={headingRef} className="ink-rise" style={{ marginTop: 52, fontSize: 52, ...delay(1.4) }}>
        {first ? `It’s yours, ${first}.` : 'It’s yours.'}
      </Title>
      <p className="ink-line ink-rise" style={{ fontSize: 23, ...delay(1.6) }}>
        One last thing before day one…
      </p>
    </div>
  )
}

/* ── Unlock (development preview until a store is connected) ──────── */

function Trial({ headingRef }) {
  const stops = [
    ['Today', 'Your whole plan unlocks. Nothing to pay.', 'M5 11V8a7 7 0 0 1 13-3M5 11h14v10H5z'],
    [`Day ${TRIAL_DAYS - 2}`, 'A heads-up that the free week is ending.', 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4'],
    [`Day ${TRIAL_DAYS}`, 'Your membership starts, unless you cancel first.', CHECK],
  ]
  return (
    <>
      <Title headingRef={headingRef} big style={{ marginTop: 40 }}>
        Try it free for a week.
      </Title>
      <p className="ink-line">No surprises. Here’s how it works.</p>
      <div className="ink-timeline">
        <i aria-hidden="true" />
        {stops.map(([when, what, icon], i) => (
          <div key={when} className={`ink-stop ${i === 2 ? 'is-last' : ''}`} style={delay(0.2 + i * 0.25)}>
            <span>
              <Svg d={icon} size={22} width={2.2} />
            </span>
            <small>{when}</small>
            <p>{what}</p>
          </div>
        ))}
      </div>
    </>
  )
}

function Plans({ headingRef, profile, name, goalMode, weeklyGoal, onSubscribe }) {
  const [plan, setPlan] = useState('year')
  const pricing = offerPricing()
  const first = firstName(name)
  const year = plan === 'year'
  return (
    <>
      <div className="ink-plan-card">
        <div style={{ flex: 1 }}>
          <small>{first ? `${first}’s plan · ready` : 'Your plan · ready'}</small>
          <p>{planSummary(profile, { goalMode, weeklyGoal })}</p>
        </div>
        <div className="ink-group" style={{ width: 36, height: 30, color: '#F4F1EA' }} aria-hidden="true">
          <i className="is-on" style={{ width: 4, background: '#F4F1EA' }} />
          <i className="is-on" style={{ width: 4, background: '#F4F1EA' }} />
          <i className="is-on" style={{ width: 4, background: '#F4F1EA' }} />
          <i className="is-on" style={{ width: 4, background: '#F4F1EA' }} />
          <b style={{ width: 50, height: 4, background: '#7AA2FF' }} />
        </div>
      </div>
      <Title headingRef={headingRef} style={{ marginTop: 20 }}>
        Unlock your plan.
      </Title>
      <ul className="ink-perks">
        {['Every workout written for you', 'Bends around busy weeks', 'See yourself getting stronger'].map((t) => (
          <li key={t}>
            <span>
              <Svg d={CHECK} size={12} width={3.6} />
            </span>
            {t}
          </li>
        ))}
      </ul>
      <div className="ink-opts" role="radiogroup" aria-label="Plan" style={{ marginTop: 20 }}>
        {[
          ['year', 'Yearly', `${pricing.year.price} a year`, pricing.year.perWeek, `${TRIAL_DAYS} days free · save ${pricing.saving}%`],
          ['month', 'Monthly', `${pricing.month.price} a month`, pricing.month.perWeek, null],
        ].map(([id, label, price, week, badge]) => (
          <Option key={id} on={plan === id} ring onClick={() => setPlan(id)} className="ink-plan">
            <Text title={label} sub={price} />
            <b style={{ fontSize: 15 }}>{week}/wk</b>
            {badge && <span className="ink-badge">{badge}</span>}
          </Option>
        ))}
      </div>
      <div style={{ flex: 1 }} />
      <button type="button" className="ink-cta" onClick={() => onSubscribe({ plan, trial: year, price: year ? OFFER_PRICES.year : OFFER_PRICES.month })}>
        {year ? 'Start my free week' : 'Subscribe monthly'}
      </button>
      <p className="ink-legal" style={{ marginTop: 8 }}>
        Preview · nothing is charged.{' '}
        {year ? `Free for ${TRIAL_DAYS} days, then ${pricing.year.price} a year.` : `${pricing.month.price} a month.`} Cancel any time.
      </p>
    </>
  )
}

/* ── Quick setup, after the paywall ───────────────────────────────── */

function StartingWeights({ headingRef, profile, set, startingPreview }) {
  const choice = profile.firstSessionMode || (preferShortFirstSession(profile) ? 'training' : 'baseline')
  return (
    <>
      <Stage src={ART.review} height="min(220px, 26dvh)" style={{ marginTop: 18 }} />
      <Kicker accent>Quick setup</Kicker>
      {startingPreview ? (
        <>
          <Title headingRef={headingRef}>Find your starting weights first?</Title>
          <div className="ink-opts" role="radiogroup" aria-label="Starting weights" style={{ marginTop: 18 }}>
            <Option on={choice === 'baseline'} onClick={() => set({ firstSessionMode: 'baseline', baseline: null })}>
              <Text title="Yes, find them first" sub={`One easy ${BASELINE_MINUTES}-minute session, then you’re set`} />
            </Option>
            <Option on={choice === 'training'} onClick={() => set({ firstSessionMode: 'training', baseline: null })}>
              <Text title="No, just start" sub="Weights get picked as you go" />
            </Option>
          </div>
        </>
      ) : (
        <>
          <Title headingRef={headingRef}>Your weights get picked as you go.</Title>
          <p className="ink-hint" style={{ marginLeft: 0 }}>
            Nothing to set up here.
          </p>
        </>
      )}
    </>
  )
}

function Gender({ headingRef, profile, set }) {
  return (
    <>
      <Kicker accent>Quick setup</Kicker>
      <Title headingRef={headingRef}>How do you describe yourself?</Title>
      <div className="ink-opts" role="radiogroup" aria-label="Gender">
        {['Woman', 'Man', 'Non-binary', 'Prefer not to say'].map((v) => (
          <Option key={v} ring on={profile.gender === v} onClick={() => set({ gender: v })}>
            <Text title={v} />
          </Option>
        ))}
      </div>
      <p className="ink-hint">Only used to pick sensible first weights.</p>
    </>
  )
}

function PhotoChoice({ headingRef, profile, set }) {
  const young = profile.ageGroup === 'under-13'
  const value = young && profile.baselineMode !== 'manual' ? 'none' : profile.baselineMode
  return (
    <>
      <Kicker accent>Quick setup</Kicker>
      <Title headingRef={headingRef}>Want to see the change?</Title>
      <Stage src={ART.photos} height="min(220px, 26dvh)" style={{ marginTop: 18 }}>
        <span className="ink-chip" style={{ left: 14, bottom: 14, fontSize: 13 }}>
          Stays private
        </span>
      </Stage>
      <div className="ink-opts" role="radiogroup" aria-label="Starting point" style={{ marginTop: 14 }}>
        {!young && (
          <Option on={value === 'photos'} onClick={() => set({ baselineMode: 'photos' })}>
            <Text title="Take starting photos" sub="Side by side later, so you can see it" />
          </Option>
        )}
        <Option on={value === 'manual'} onClick={() => set({ baselineMode: 'manual' })}>
          <Text title="Height and weight" sub="Just the numbers" />
        </Option>
        <Option on={value === 'none'} onClick={() => set({ baselineMode: 'none' })}>
          <Text title="Not for now" sub="You can start any time" />
        </Option>
      </div>
    </>
  )
}

function Manual({ headingRef, profile, manualEntry, set, onPhotos, onSkip }) {
  return (
    <>
      <Kicker accent>Quick setup</Kicker>
      <Title headingRef={headingRef}>Your details</Title>
      <div style={{ marginTop: 18 }}>
        <ManualBaselineFields value={manualEntry} onChange={(entry) => set({ manualEntry: entry })} />
      </div>
      {profile.ageGroup !== 'under-13' && (
        <button type="button" className="ink-link" onClick={onPhotos}>
          Use photos instead
        </button>
      )}
      <button type="button" className="ink-link" onClick={onSkip}>
        Skip measurements
      </button>
    </>
  )
}

function DayOne({ headingRef, profile, name, startsNow }) {
  const first = firstName(name)
  const when = { now: 'Right now', later: 'Later today', unsure: 'Whenever you’re ready' }[profile.firstSession] || 'Whenever you’re ready'
  return (
    <div style={{ display: 'flex', flex: 1, flexDirection: 'column', justifyContent: 'center' }}>
      <Kicker accent>Day one</Kicker>
      <Title headingRef={headingRef} className="ink-rise" style={{ fontSize: 56, lineHeight: 0.96 }}>
        {first ? `Welcome to Tally, ${first}.` : 'Welcome to Tally.'}
      </Title>
      <div className="ink-waiting ink-rise" style={delay(0.3)}>
        <i aria-hidden="true" />
        <div>
          <p style={{ margin: 0, fontFamily: "'Fraunces Variable', Georgia, serif", fontSize: 22, fontWeight: 560 }}>
            {startsNow ? 'Your first mark starts now.' : 'Your first mark is waiting.'}
          </p>
          <p className="ink-hint" style={{ margin: '4px 0 0' }}>
            {when}
          </p>
        </div>
      </div>
    </div>
  )
}

/* ── Router and frame ─────────────────────────────────────────────── */

const SCREENS = {
  welcome: Hook,
  reason: Reason,
  'reason-moment': ReasonMoment,
  about: About,
  age: Age,
  hello: Hello,
  goal: Goal,
  'goal-moment': GoalMoment,
  physique: Physique,
  experience: Experience,
  'experience-moment': ExperienceMoment,
  'page-one': PageScreen,
  'chapter-two': Opener,
  rhythm: Rhythm,
  'rhythm-moment': RhythmMoment,
  time: Time,
  'time-moment': TimeMoment,
  location: Location,
  home: Home,
  equipment: Environment,
  'home-loads': Environment,
  movement: Movement,
  'place-moment': PlaceMoment,
  when: When,
  'busy-moment': BusyMoment,
  'page-two': PageScreen,
  'chapter-three': Opener,
  comfort: Comfort,
  'comfort-moment': ComfortMoment,
  sports: Sports,
  'sport-choice': SportChoice,
  priority: Priority,
  'sport-moment': SportMoment,
  variety: Variety,
  'variety-moment': VarietyMoment,
  'page-three': PageScreen,
  'chapter-four': Opener,
  'building-demo': Writing,
  'plan-ready': PlanReady,
  handled: Handled,
  'learns-moment': LearnsMoment,
  projection: Projection,
  pledge: Pledge,
  sign: Sign,
  signed: Signed,
  'paywall-reminder': Trial,
  'paywall-plans': Plans,
  'starting-weights': StartingWeights,
  gender: Gender,
  'photo-choice': PhotoChoice,
  manual: Manual,
  'ready-demo': DayOne,
}
/** Screens with their own main button, or none at all. */
const OWN_CTA = ['building-demo', 'sign', 'paywall-plans']
const CTA = {
  welcome: 'Write my plan',
  hello: 'Let’s go',
  'chapter-two': 'Start',
  'chapter-three': 'Start',
  'chapter-four': 'Write it',
  'page-one': 'On to your week',
  'page-two': 'On to your body',
  'page-three': 'Write my plan',
  'busy-moment': 'Good to know',
  'plan-ready': 'Love it',
  projection: 'I want that',
}
/** Steps that show no tally in the header (the hook, pages, the unlock). */
const NO_TALLY = ['welcome', 'page-one', 'page-two', 'page-three', 'signed', ...PAYWALL_STEPS]

export default function InkOnboarding(props) {
  const { step, steps, profile, onPrimary, onBack, onExit, checkingAge, environmentValid, manualValid, startsNow } = props
  if (TRIAL_INTRO_STEPS.includes(step)) return <InkTrialIntro {...props} />
  const Screen = SCREENS[step]
  const dark = INK_DARK_STEPS.includes(step)
  const { chapter, marks } = inkProgress(step, steps)
  const disabled =
    (step === 'reason' && !profile.onboardingReason) ||
    (step === 'age' && (checkingAge || !profile.onboardingAgeConfirmed)) ||
    (['equipment', 'home-loads'].includes(step) && !environmentValid) ||
    (step === 'sport-choice' && !profile.sports.length) ||
    (step === 'pledge' && !FIRST_SESSION_OPTIONS.some(([id]) => id === profile.firstSession)) ||
    (step === 'manual' && !manualValid)
  const label =
    step === 'comfort'
      ? profile.avoidMuscles?.length
        ? 'Continue'
        : 'All good, skip'
      : step === 'ready-demo'
        ? startsNow
          ? 'Start my first workout'
          : 'Go to my plan'
        : CTA[step] || 'Continue'
  return (
    <div className={`ink ${dark ? 'ink--dark' : ''}`}>
      <div className="ink-frame">
        {step !== 'welcome' && (
          <div className="ink-head">
            {onBack ? (
              <button type="button" className="ink-round" aria-label="Back" onClick={onBack}>
                <Svg d="M15 5l-7 7 7 7" width={2.2} />
              </button>
            ) : (
              <span className="ink-spacer" />
            )}
            {NO_TALLY.includes(step) ? <span /> : <Tally chapter={chapter} marks={marks} />}
            {onExit ? (
              <button type="button" className="ink-round ink-round--ghost" aria-label="Exit setup for testing" title="Exit setup for testing" onClick={onExit}>
                <Svg d="M6 6l12 12M18 6L6 18" size={14} width={2.4} />
              </button>
            ) : (
              <span className="ink-spacer" />
            )}
          </div>
        )}
        <div key={step} className="ink-body">
          {Screen ? <Screen {...props} /> : null}
        </div>
        {!OWN_CTA.includes(step) && (
          <div className="ink-foot">
            <button type="button" className="ink-cta" disabled={disabled} onClick={onPrimary}>
              {label}
            </button>
            {step === 'about' && (
              <button type="button" className="ink-link" onClick={props.onNext}>
                Skip
              </button>
            )}
            {step === 'welcome' && (
              <>
                <p className="ink-legal">{HEALTH_NOTICE}</p>
                <div className="ink-legal-links">
                  <InfoButton page="privacy" publicLink />
                  <InfoButton page="health" publicLink />
                  <InfoButton page="support" publicLink />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
