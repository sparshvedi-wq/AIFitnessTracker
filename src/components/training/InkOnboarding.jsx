// First-run setup, four chapters: one question a screen, a short moment after
// most answers, and a page closing each chapter that says the answers back.
// Nothing here shows numbers or how the planner works; the screens show what
// training will feel like. TrainingProfile owns the answers and the step.
import { useEffect, useState } from 'react'
import './ink-onboarding.css'
import './ink-look.css'
import { answersLook } from '../../lib/look.js'
import { isAdult, isTeen } from '../../lib/ai-privacy.js'
import { eventOf, sportMoment } from '../../lib/ending.js'
import { ONBOARDING_ART } from '../../lib/onboarding-art.js'
import { PHOTO_AI_STEPS, REASON_OPTIONS, REASON_BARRIERS } from '../../lib/onboarding.js'
import { EXPERIENCE_OPTIONS, TIME_OPTIONS, VARIETY_OPTIONS } from '../../lib/onboarding-questions.js'
import { FIRST_SESSION_OPTIONS } from '../../lib/onboarding-demo.js'
import { physiqueOptions, physiqueChoice } from '../../lib/physique-preferences.js'
import { placesOf, resolvePlace } from '../../lib/places.js'
import { SPORTS } from '../../lib/sports.js'
import { BASELINE_MINUTES, preferShortFirstSession } from '../../lib/baseline.js'
import {
  INK_DARK_STEPS,
  INK_PAGES,
  areasPhrase,
  inkProgress,
  pageRows,
  sportLabel,
  weekDays,
  writingLines,
} from '../../lib/onboarding-ink.js'
import { HEALTH_NOTICE, InfoButton } from '../AppInformation.jsx'
import BodyAreaPicker from './BodyAreaPicker.jsx'
import { InkBarbell, InkEquipment, InkWeights } from './InkEquipment.jsx'
import MovementFields from './MovementFields.jsx'
import ManualBaselineFields from './ManualBaselineFields.jsx'
import InkEnding, { isEndingScreen } from './InkEnding.jsx'
import Sign from './InkSignature.jsx'
import { Age, ExactAge, Target, TargetEvent } from './InkTarget.jsx'
import { PhotoAllow, PhotoAsk, PhotoNext, PhotoOffer, PhotoRead, PhotoRest, PhotoTop } from './InkPhotoAI.jsx'
import { TeenPhoto, TeenSaved } from './InkTeenPhoto.jsx'
import { Capsule, CapsuleAI, CapsuleScan, CapsuleSealed } from './InkCapsule.jsx'
import { reducedMotion } from './story-kit.jsx'
import { CHECK, Kicker, Option, Svg, Text, Title, delay, firstName } from './ink-kit.jsx'

const ART = ONBOARDING_ART
const DAY_NAMES = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/* ── Small pieces ─────────────────────────────────────────────────── */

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
function Stage({ src, height, cover = false, children, className = '', style }) {
  return (
    <div className={`ink-stage ${className}`} style={{ height, ...style }}>
      {src && <img src={src} alt="" className={cover ? 'is-cover' : ''} />}
      {children}
    </div>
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
/* ── I · You ──────────────────────────────────────────────────────── */

/* The opening: the hook, what they've tried, what that costs, and the fix. */

/** The Tally mark becomes a rising graph: strokes grow into bars, a baseline draws in, the slash lifts into the arrow. */
function Hook({ headingRef }) {
  return (
    <>
      <svg className="ink-open-mark" viewBox="0 0 240 236" role="img" aria-label="The Tally mark turns into a rising graph">
        <g className="ink-open-logo">
          <g transform="translate(25 77) scale(6.8)" fill="none" strokeLinecap="round">
            <path d="M5 3c.4 5 .2 11-.3 16M11 2c.3 6 .1 12-.2 17M17 3c.2 5 .3 11 0 16M23 2c.3 6 0 12-.3 17" stroke="#ECE9E2" strokeWidth="2.2" />
          </g>
        </g>
        <g className="ink-open-graph">
          {/* Each bar starts exactly over one stroke of the mark, so the strokes become the bars. */}
          {[60, 90, 120, 150].map((height, i) => (
            <rect key={height} className="ink-open-bar" x={50 + i * 40.8} y={56} width={18} height={150} rx={9}
              style={{ '--rise': height / 150, animationDelay: i * 0.1 + 's' }} />
          ))}
          <path className="ink-open-base" d="M9 216h222" />
        </g>
        <g className="ink-open-arrow">
          <path d="M1 15c8-3 17-7 26-11" />
          <path className="ink-open-head" d="M24.4 3.4 27 4l-1.1 2.5" />
        </g>
      </svg>
      <Title headingRef={headingRef} big className="ink-rise ink-open-title">
        Build a plan that fits you.
      </Title>
      <p className="ink-open-sub ink-rise">Tell Tally about your week. It writes the workouts around it.</p>
    </>
  )
}

export const TRIED_OPTIONS = [
  ['random', 'Random workouts'],
  ['videos', 'Videos and online plans'],
  ['friend', 'A friend’s routine'],
  ['app', 'Another app'],
  ['classes', 'Classes'],
  ['none', 'Nothing yet'],
]
function Tried({ headingRef, profile, set }) {
  const picked = profile.triedBefore || []
  const flip = (id) => {
    if (id === 'none') return set({ triedBefore: picked.includes('none') ? [] : ['none'] })
    const rest = picked.filter((x) => x !== 'none')
    set({ triedBefore: rest.includes(id) ? rest.filter((x) => x !== id) : [...rest, id] })
  }
  return (
    <>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 18 }}>
        What have you tried?
      </Title>
      <div className="ink-opts" role="group" aria-label="What have you tried?" style={{ marginTop: 24 }}>
        {TRIED_OPTIONS.map(([id, label]) => {
          const on = picked.includes(id)
          return (
            <button key={id} type="button" role="checkbox" aria-checked={on} className={`ink-opt ${on ? 'is-on' : ''}`} onClick={() => flip(id)}>
              <Text title={label} />
              <span className="ink-open-box" aria-hidden="true">
                {on && <Svg d={CHECK} size={14} width={3.4} />}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

const UNEVEN = [
  ['Chest', 92, 1],
  ['Arms', 86, 1],
  ['Shoulders', 64, 1],
  ['Back', 30, 0],
  ['Core', 26, 0],
  ['Legs', 18, 0],
]
const EVEN = [84, 80, 82, 86, 80, 88]
function Bars({ even, label }) {
  return (
    <div className={`ink-open-bars ${even ? 'is-even' : ''}`} role="img" aria-label={label}>
      {UNEVEN.map(([name, width, lit], i) => (
        <div key={name} className="ink-open-row">
          <span>{name}</span>
          <div>
            <b className={lit ? 'is-lit' : ''} style={even ? { width: `${EVEN[i]}%`, '--from': `${width}%` } : { width: `${width}%`, animationDelay: `${0.3 + i * 0.1}s` }} />
          </div>
        </div>
      ))}
    </div>
  )
}
// Above the bars, so they read as an example of what they picked, not a measurement.
const EXAMPLE_WEEK = {
  random: 'An example week of picking workouts as you go',
  videos: 'An example week of following videos',
  friend: 'An example week of a friend’s routine',
  app: 'An example week of a one-size app plan',
  classes: 'An example week of classes',
  none: 'An example week without a plan',
}
function Stakes({ headingRef, profile }) {
  const tried = profile.triedBefore || []
  const first = tried[0]
  const friction = {
    random: 'Hard to see what to repeat',
    videos: 'Hard to fit videos to your week',
    friend: 'Their setup may be different',
    app: 'The plan may ignore your equipment',
    classes: 'Fixed times can get in the way',
    none: 'Hard to know where to start',
  }[first] || 'Hard to tell which moves fit'
  const signals = [friction, 'Sessions can be hard to repeat', 'Progress can be hard to see']
  return (
    <>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 18 }}>
        One-size plans leave gaps.
      </Title>
      <p className="ink-open-note">{EXAMPLE_WEEK[first] || 'An example week'}</p>
      <Bars label="Illustration: chest and arms get most of the work, while back, core and legs get little" />
      <ul className="ink-open-costs">
        {signals.map((line, i) => (
          <li key={line} style={{ animationDelay: `${1.3 + i * 0.3}s` }}>
            <i />
            {line}
          </li>
        ))}
      </ul>
    </>
  )
}
const ADAPTS = [
  ['Short on time?', 'A shorter session.'],
  ['At home?', 'Moves for your gear.'],
  ['Getting stronger?', 'Heavier sets.'],
]
function Adapts({ headingRef }) {
  return (
    <>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 18 }}>
        Tally trains all of you.
      </Title>
      <Bars even label="The same muscle groups, now trained evenly" />
      <p className="ink-open-line">The plan adjusts as your week changes.</p>
      <ul className="ink-open-costs ink-open-costs--fix">
        {ADAPTS.map(([when, then], i) => (
          <li key={when} style={{ animationDelay: `${1.6 + i * 0.25}s` }}>
            <i />
            <span>
              {when} <b>{then}</b>
            </span>
          </li>
        ))}
      </ul>
    </>
  )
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
            </div>
          )
        })}
      </div>
    </>
  )
}

const REASON_MOMENT = {
  lift: { art: 'goal', title: 'Know where to start.', line: 'Take the first step with a workout you can picture doing.' },
  time: { art: 'time', title: 'Short days still count.', line: 'Fifteen minutes? There’s a workout for that.', clock: true },
  places: { art: 'location', title: 'Gym or living room.', line: 'You never lose your place.' },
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
            <circle cx="52" cy="52" r="48" fill="none" stroke="rgb(var(--panel))" strokeWidth="6" strokeLinecap="round" strokeDasharray="302" strokeDashoffset="75" transform="rotate(-90 52 52)" />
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
        Let’s build this around you.
      </p>
      <Stage src={ART.rhythm} style={{ flex: 1, minHeight: 160, marginTop: 18 }} />
    </>
  )
}

const TEEN_GOAL_ART = { 'Build muscle': 'experience', 'Get stronger': 'review', 'General fitness': 'rhythm' }

function Goal({ headingRef, profile, set }) {
  const teen = isTeen(profile)
  const options = [
    ['Build muscle', 'Build muscle', 'muscle'],
    ['Get stronger', 'Get stronger', 'strength'],
    ...(isAdult(profile) ? [['Lose weight', 'Lose weight', 'weight']] : []),
    ['General fitness', 'Feel fitter', 'goal'],
  ]
  return (
    <>
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>What do you want most?</Title>
      <div className="ink-grid" role="radiogroup" aria-label="Main goal">
        {options.map(([id, label, art]) => {
          const on = Boolean(profile.picked?.goal) && profile.goal === id
          const scene = (teen && TEEN_GOAL_ART[id]) || art
          return (
            <button key={id} type="button" role="radio" aria-checked={on} className={`ink-card ${on ? 'is-on' : ''}`} style={{ height: options.length > 3 ? 'min(200px, 24dvh)' : 'min(210px, 25dvh)' }} onClick={() => set({ goal: id, picked: { ...profile.picked, goal: true } })}>
              <img src={ART[scene]} alt="" className={scene === 'goal' ? 'is-cover' : ''} />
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
  'Get stronger': { art: 'strength', title: 'Stronger, for real life.', chip: 'Strength you can use' },
  'Build muscle': { art: 'muscle', title: 'Build muscle through practice.', chip: 'Sets you can build on' },
  'Lose weight': { art: 'weight', title: 'Find a rhythm you can keep.', chip: 'Fit sessions into your week' },
  'General fitness': { art: 'goal', title: 'Fitter, for everyday life.', chip: 'More energy for your day' },
}
function GoalMoment({ headingRef, profile }) {
  const m = GOAL_MOMENT[profile.goal] || GOAL_MOMENT['General fitness']
  const teen = isTeen(profile)
  const art = (teen && TEEN_GOAL_ART[profile.goal]) || m.art
  const teenChip = { 'Get stronger': 'Learn the moves', 'General fitness': 'Find what you enjoy' }
  const chip = (teen && teenChip[profile.goal]) || m.chip
  return (
    <>
      <Stage src={ART[art]} cover={art === 'goal'} height="min(390px, 44dvh)" style={{ marginTop: 18 }}>
        <span className="ink-chip" style={{ left: 12, bottom: 12, ...delay(0.35) }}>{chip}</span>
      </Stage>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 24 }}>
        {m.title}
      </Title>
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

const LIFTED = { 'Starting out': 'New to it', 'Some experience': 'A little', Experienced: 'A lot' }
const LIFTED_LINE = {
  'Starting out': 'Everyone starts somewhere.',
  'Some experience': 'You know more than you think.',
  Experienced: 'The hard part’s behind you.',
}
/** Three words, no sub-lines. The reassurance that had its own screen appears under the pick. */
function Experience({ headingRef, profile, set }) {
  return (
    <>
      <Title headingRef={headingRef} style={{ marginTop: 18 }}>Lifted before?</Title>
      <div className="ink-opts" role="radiogroup" aria-label="Experience">
        {EXPERIENCE_OPTIONS.map(([id], i) => (
          <Option
            key={id}
            on={Boolean(profile.picked?.experience) && profile.experience === id}
            onClick={() => set({ experience: id, picked: { ...profile.picked, experience: true } })}
            icon={
              <span style={{ display: 'flex', gap: 5, width: 40, justifyContent: 'center' }} aria-hidden="true">
                {Array.from({ length: i + 1 }, (_, k) => (
                  <i key={k} style={{ width: 4, height: 26, borderRadius: 2, background: 'currentColor' }} />
                ))}
              </span>
            }
          >
            <Text title={LIFTED[id] || id} />
          </Option>
        ))}
      </div>
      {profile.picked?.experience && LIFTED_LINE[profile.experience] && (
        <p key={profile.experience} className="ink-line ink-rise" style={{ marginTop: 18 }}>
          {LIFTED_LINE[profile.experience]}
        </p>
      )}
    </>
  )
}

/** Retired from the first run; an older saved draft can still land here. */
function ExperienceMoment({ headingRef, profile }) {
  return (
    <>
      <Stage src={ART.experience} height="min(280px, 32dvh)" style={{ marginTop: 18 }} />
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 14 }}>
        {LIFTED_LINE[profile.experience] || LIFTED_LINE['Starting out']}
      </Title>
    </>
  )
}

/* ── Pages ────────────────────────────────────────────── */

const PAGE_TITLE = { 'page-one': 'That’s you.', 'page-two': 'That’s your week.', 'page-three': 'That’s your style.' }
/** The end of a chapter. Each answer opens its question again. */
function PageScreen({ headingRef, step, profile, goalMode, weeklyGoal, goTo }) {
  const done = INK_PAGES.indexOf(step) + 1
  return (
    <div className="ink-recap">
      <div className="ink-recap-marks" role="img" aria-label={`${done} of 4 chapters done`}>
        {Array.from({ length: done }, (_, i) => (
          <BigGroup key={i} faint={i < done - 1} />
        ))}
      </div>
      <Title headingRef={headingRef}>{PAGE_TITLE[step]}</Title>
      <ul className="ink-recap-rows">
        {pageRows(step, profile, { goalMode, weeklyGoal }).map((row, i) => (
          <li key={row.step} style={delay(0.25 + i * 0.12)}>
            <button type="button" aria-label={`${row.lead} ${row.answer}. Change`} onClick={() => goTo(row.step)}>
              <small>{row.lead}</small>
              <span>{row.answer}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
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
    </>
  )
}

/** How a session's minutes split: warm-up, the work, the finish. */
const SPLIT = { 15: [3, 10, 2], 30: [5, 21, 4], 45: [7, 32, 6], 60: [8, 45, 7] }
function TimeMoment({ headingRef, profile }) {
  const minutes = profile.flexibleTime ? 30 : SPLIT[profile.minutes] ? profile.minutes : 30
  const parts = SPLIT[minutes]
  return (
    <>
      <p className="ink-time-big ink-rise" style={{ marginTop: 'min(70px, 8dvh)' }}>
        {profile.flexibleTime ? 'Any' : minutes}
        <small>{profile.flexibleTime ? ' time' : ' min'}</small>
      </p>
      <div className="ink-split" role="img" aria-label={`${parts[0]} minutes warming up, ${parts[1]} on strength, ${parts[2]} to finish`}>
        {['Warm', 'Strength', 'Finish'].map((label, i) => (
          <div key={label} style={{ flexGrow: parts[i], ...delay(0.3 + i * 0.35) }} className={i === 1 ? 'is-main' : ''}>
            <i />
            <span>{label}</span>
            <small>{parts[i]}m</small>
          </div>
        ))}
      </div>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 44, ...delay(1.3) }}>
        Every minute counts.
      </Title>
    </>
  )
}

const PLACE_DETAIL = { gym: 'Machines, weights, everything', home: 'Works with whatever you have', 'on-the-go': 'No equipment needed' }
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
        {both ? 'Two places. One plan.' : home ? 'Your living room is enough.' : 'Walk in like you own it.'}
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
                <circle cx={cx} cy={cy} r="11" fill={id === 'varies' ? 'currentColor' : on ? 'rgb(var(--accent))' : 'rgb(var(--panel))'} fillOpacity={id === 'varies' ? 0.5 : 1} />
              </svg>
              {label}
            </button>
          )
        })}
      </div>
    </>
  )
}

/** A missed day: its session slides to the next open day, on a loop. */
function BusyMoment({ headingRef, goalMode, weeklyGoal }) {
  const days = weekDays(goalMode === 'target' ? weeklyGoal : 3)
  const missed = days.findIndex((on, i) => on && i > 0 && i < 6 && !days[i + 1])
  const from = missed === -1 ? 2 : missed
  return (
    <>
      <div className="ink-slide-week" style={{ marginTop: 'min(70px, 8dvh)', '--from': from }} aria-hidden="true">
        {DAY_NAMES.map((d, i) => (
          <div key={i} className={i === from ? 'is-missed' : days[i] && i !== from ? 'is-on' : ''}>
            <span>{d}</span>
            <i />
          </div>
        ))}
        <b className="ink-slide-session" />
      </div>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 44 }}>
        Miss a day? Tally’s got it covered.
      </Title>
      <p className="ink-line ink-rise" style={delay(0.35)}>
        The week moves to fit.
      </p>
    </>
  )
}

/* ── III · Your body ──────────────────────────────────────────────── */

function Comfort({ headingRef, profile, set }) {
  return (
    <>
      <Kicker>Your body</Kicker>
      <Title headingRef={headingRef}>Any sore spots?</Title>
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
        Noted. We’ll look after that.
      </Title>
      <p className="ink-line ink-rise" style={delay(0.3)}>
        From your very first workout.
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

function SportChoice({ headingRef, profile, set, onPrimary }) {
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
      {q && !shown.length && (
        <>
          <p className="ink-hint" style={{ textAlign: 'center' }}>
            {profile.sports.length ? 'No match. Try another name.' : 'No match. Not every sport is listed yet.'}
          </p>
          {/* An unlisted sport is still a yes: go on without naming it. */}
          {!profile.sports.length && (
            <button type="button" className="ink-link" onClick={onPrimary}>
              Continue without picking one
            </button>
          )}
        </>
      )}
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
  const { lead, line } = sportMoment(profile)
  const art = profile.sports?.length === 1 && profile.sports[0] === 'tennis' ? ART.priority : ART.sports
  return (
    <>
      <Stage src={art} height="min(320px, 31dvh)" style={{ marginTop: 14 }} />
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 20 }}>
        {lead}
      </Title>
      <p className="ink-line ink-rise" style={delay(0.25)}>{line}</p>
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
          <span className="ink-chip" style={{ left: 12, bottom: 12, background: 'var(--ink-accent-on-dark)', fontSize: 13, ...delay(0.8) }}>
            {familiar ? 'Old favourite' : 'Something new'}
          </span>
        </div>
      </div>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 36, ...delay(0.4) }}>
        {familiar ? 'Moves you’ll own.' : 'Never bored. Never lost.'}
      </Title>
      <p className="ink-line ink-rise" style={delay(0.6)}>
        {familiar ? 'Getting good is the fun part.' : 'A fresh twist now and then.'}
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
          <b style={{ width: 164, height: 12, borderRadius: 6, background: 'var(--ink-accent-on-dark)', animationDelay: '2.1s' }} />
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

/** The first week, built. Every week after it is shaped by the one before. */
function PlanReady({ headingRef, goalMode, weeklyGoal }) {
  const days = weekDays(goalMode === 'target' ? weeklyGoal : 3)
  return (
    <>
      <Kicker accent>Week one</Kicker>
      <Title headingRef={headingRef} big>Your first week is built.</Title>
      <div className="ink-sheet" style={{ marginTop: 26, padding: '22px 18px' }}>
        <Week days={days} height="min(170px, 20dvh)" />
      </div>
      <p className="ink-line ink-rise" style={{ marginTop: 22, ...delay(0.9) }}>
        Week two learns from it.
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
                  {g.done && <b style={hero ? { background: 'var(--ink-accent-on-dark)' } : undefined} />}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Title headingRef={headingRef} big className="ink-rise" style={{ marginTop: 24, ...delay(0.9) }}>
        It gets to know you.
      </Title>
    </>
  )
}

function Projection({ headingRef, name, profile }) {
  const first = firstName(name)
  const finish = { 'Build muscle': 'Build on those sets', 'Get stronger': 'Build strength steadily', 'Lose weight': 'Find a routine that fits' }[profile.goal] || 'Feel fitter over time'
  const art = (isTeen(profile) && TEEN_GOAL_ART[profile.goal]) || 'strength'
  const stages = [
    { src: ART.neutral, label: 'Starting point', caption: 'Get started' },
    { src: ART.goal, label: 'Practice the moves', caption: 'Find a rhythm', crop: true },
    { src: ART[art], label: finish, caption: 'Build on it' },
  ]
  return (
    <>
      <Title headingRef={headingRef} style={{ marginTop: 26 }}>
        {first ? `Here’s where this goes, ${first}.` : 'Here’s where this goes.'}
      </Title>
      <div className="ink-projection" role="img" aria-label={'Get started, find your rhythm, then ' + finish.toLowerCase()}>
        <div className="ink-projection-row">
          {stages.map(({ label }, i) => (
            <span key={label} className={`ink-projection-chip${i === 2 ? ' is-ink' : ''}`} style={delay(0.35 + i * 0.15)}>
              {label}
            </span>
          ))}
        </div>
        <div className="ink-projection-row ink-projection-images">
          {stages.map(({ src, caption, crop }) => (
            <div key={caption} className={crop ? 'is-cropped' : undefined}>
              <img src={src} alt="" />
            </div>
          ))}
        </div>
        <div className="ink-projection-row ink-projection-foot">
          {stages.map(({ caption }) => <span key={caption}>{caption}</span>)}
        </div>
      </div>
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
            <b style={{ background: 'var(--ink-accent-on-dark)', animationDelay: `${0.2 + i * 0.3}s` }} />
          </div>
        ))}
      </div>
      <Title headingRef={headingRef} className="ink-rise" style={{ marginTop: 52, fontSize: 52, ...delay(1.4) }}>
        {first ? `It’s yours, ${first}.` : 'It’s yours.'}
      </Title>
    </div>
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
          <Title headingRef={headingRef}>
            {startingPreview.weighted === false ? 'Find your starting point first?' : 'Find your starting weights first?'}
          </Title>
          <div className="ink-opts" role="radiogroup" aria-label="Starting weights" style={{ marginTop: 18 }}>
            <Option on={choice === 'baseline'} onClick={() => set({ firstSessionMode: 'baseline', baseline: null })}>
              <Text title="Yes, find them first" sub={`One easy ${BASELINE_MINUTES}-minute session, then you’re set`} />
            </Option>
            <Option on={choice === 'training'} onClick={() => set({ firstSessionMode: 'training', baseline: null })}>
              <Text title="No, just start" sub={startingPreview.weighted === false ? 'Reps get picked as you go' : 'Weights get picked as you go'} />
            </Option>
          </div>
        </>
      ) : (
        <>
          <Title headingRef={headingRef}>Your weights get picked as you go.</Title>
          <p className="ink-hint">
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
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>How do you describe yourself?</Title>
      <div className="ink-opts" role="radiogroup" aria-label="Gender">
        {['Woman', 'Man', 'Non-binary', 'Prefer not to say'].map((v) => (
          <Option key={v} ring className={v === 'Prefer not to say' ? 'ink-opt--secondary' : ''} on={Boolean(profile.picked?.gender) && profile.gender === v} onClick={() => set({ gender: v, picked: { ...profile.picked, gender: true } })}>
            <Text title={v} />
          </Option>
        ))}
      </div>
    </>
  )
}

function Manual({ headingRef, manualEntry, set, onPhotos, onSkip }) {
  return (
    <>
      <Kicker accent>Quick setup</Kicker>
      <Title headingRef={headingRef}>Your details</Title>
      <div style={{ marginTop: 18 }}>
        <ManualBaselineFields value={manualEntry} onChange={(entry) => set({ manualEntry: entry })} />
      </div>
      {onPhotos && (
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
  tried: Tried,
  stakes: Stakes,
  adapts: Adapts,
  reason: Reason,
  'reason-moment': ReasonMoment,
  about: About,
  age: Age,
  'exact-age': ExactAge,
  hello: Hello,
  goal: Goal,
  'goal-moment': GoalMoment,
  physique: Physique,
  target: Target,
  'target-event': TargetEvent,
  experience: Experience,
  'experience-moment': ExperienceMoment,
  'page-one': PageScreen,
  rhythm: Rhythm,
  'rhythm-moment': RhythmMoment,
  time: Time,
  'time-moment': TimeMoment,
  location: Location,
  home: Home,
  equipment: InkEquipment,
  'home-loads': InkWeights,
  'home-kettlebells': InkWeights,
  'home-barbell': InkBarbell,
  movement: Movement,
  'place-moment': PlaceMoment,
  when: When,
  'busy-moment': BusyMoment,
  'page-two': PageScreen,
  comfort: Comfort,
  'comfort-moment': ComfortMoment,
  sports: Sports,
  'sport-choice': SportChoice,
  priority: Priority,
  'sport-moment': SportMoment,
  variety: Variety,
  'variety-moment': VarietyMoment,
  'page-three': PageScreen,
  'building-demo': Writing,
  'plan-ready': PlanReady,
  handled: Handled,
  'learns-moment': LearnsMoment,
  projection: Projection,
  pledge: Pledge,
  sign: Sign,
  signed: Signed,
  capsule: Capsule,
  'capsule-sealed': CapsuleSealed,
  'capsule-ai': CapsuleAI,
  'capsule-scan': CapsuleScan,
  'starting-weights': StartingWeights,
  gender: Gender,
  'photo-choice': PhotoAsk,
  'photo-ai': PhotoOffer,
  'photo-allow': PhotoAllow,
  'photo-read': PhotoRead,
  'photo-top': PhotoTop,
  'photo-next': PhotoNext,
  'photo-rest': PhotoRest,
  'photo-teen': TeenPhoto,
  'photo-teen-saved': TeenSaved,
  manual: Manual,
  'ready-demo': DayOne,
}
/** Screens with their own main button, or none at all. */
const OWN_CTA = ['building-demo', 'sign', 'photo-choice', 'photo-teen', ...PHOTO_AI_STEPS, 'capsule', 'capsule-sealed', 'capsule-ai', 'capsule-scan']
const CTA = { welcome: 'Get started', adapts: 'Build my plan' }
/** Steps that show no tally in the header (the hook, the pages). */
const NO_TALLY = ['welcome', 'tried', 'stakes', 'adapts', 'page-one', 'page-two', 'page-three', 'signed', 'capsule', 'capsule-sealed', 'capsule-ai', 'capsule-scan']

export default function InkOnboarding(props) {
  const { step, steps, profile, onPrimary, onBack, onExit, checkingAge, environmentValid, manualValid, startsNow } = props
  if (isEndingScreen(step)) return <InkEnding {...props} />
  const Screen = SCREENS[step]
  const dark = INK_DARK_STEPS.includes(step) || ['welcome', 'stakes'].includes(step)
  const { chapter, marks } = inkProgress(step, steps)
  const disabled =
    (step === 'tried' && !profile.triedBefore?.length) ||
    (step === 'reason' && !profile.onboardingReason) ||
    (step === 'age' && (checkingAge || !profile.onboardingAgeConfirmed)) ||
    (['home-loads', 'home-kettlebells'].includes(step) && !environmentValid) ||
    (['gender', 'goal'].includes(step) && !profile.picked?.[step]) ||
    (step === 'target' && !profile.targetBy) ||
    (step === 'target-event' && !eventOf(profile)) ||
    (step === 'sport-choice' && !profile.sports.length) ||
    (step === 'experience' && !profile.picked?.experience) ||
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
  // The colors and lettering follow their answers as they give them.
  const look = answersLook(profile)
  return (
    <div className={`ink ${dark ? 'ink--dark' : ''}`} data-look={look.color} data-letters={look.letters} data-tone={look.tone} data-energy={look.energy} data-play={look.play}>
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
            {import.meta.env.DEV && onExit ? (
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
