// The part between signing the plan and the paywall, told like somebody is
// talking to them. Each screen is a few quiet lines that appear one at a time,
// then the one that has to land. Tapping the screen shows the rest at once.
// lib/ending.js decides what it says; the words are in lib/ending-words.js.
import { useLayoutEffect, useRef, useState } from 'react'
import {
  LONG_OPTIONS,
  bigDay,
  endingStory,
  isAdult,
  isTeen,
  payTimeline,
  toggleAvoid,
  whoOptions,
} from '../../lib/ending.js'
import { OFFER_PRICES, offerPricing } from '../../lib/onboarding-demo.js'
import { CHECK, Svg } from './ink-kit.jsx'
import './ink-ending.css'
import './ink-look.css'
import { answersLook } from '../../lib/look.js'

// Before and after pictures go in src/assets/before-after, named like
// woman-18-before.jpg and woman-18-after.jpg. Ages: 18, 30, 45, 60.
const PICTURES = import.meta.glob('../../assets/before-after/*.{png,jpg,jpeg,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
})
const picture = (name) => Object.entries(PICTURES).find(([path]) => path.includes(`/${name}.`))?.[1]

const BLUE = [
  'end-fresh',
  'end-dream',
  'end-wear-dream',
  'end-feel',
  'end-day',
  'end-them',
  'end-photos',
  'end-regret',
  'paywall-plans',
]
export const isEndingScreen = (step) =>
  step === 'target-moment' || step === 'paywall-plans' || step.startsWith('end-')
const themeOf = (step) =>
  ['end-why', 'end-who', 'end-wear'].includes(step) ? 'paper' : BLUE.includes(step) ? 'blue' : 'dark'

/** When each line starts, leaving time to read the one before it. */
const readTime = (text) => 0.9 + text.split(' ').length * 0.17
function pace(lines, start = 0.2) {
  let at = start
  const starts = lines.map((line) => {
    const mine = at
    at += readTime(line)
    return mine
  })
  return [starts, at]
}

function Say({ at, children }) {
  return (
    <p className="ink-end-say" style={{ animationDelay: `${at}s` }}>
      {children}
    </p>
  )
}

/**
 * The line that has to land, a word at a time. It takes the largest size that
 * breaks into even lines at this width, then shrinks if the screen is short.
 */
function Big({ text, at = 0.4, max = 72, headingRef }) {
  const box = useRef(null)
  useLayoutEffect(() => {
    const node = box.current
    const fit = () => {
      const width = node.clientWidth
      if (!width) return
      let best = null
      for (let size = max; size >= 34; size -= 2) {
        node.style.fontSize = `${size}px`
        const rows = new Map()
        for (const word of node.children) {
          const row = rows.get(word.offsetTop) || [word.offsetLeft, 0, 0]
          row[1] = word.offsetLeft + word.offsetWidth
          row[2] += word.textContent.length
          rows.set(word.offsetTop, row)
        }
        const widths = [...rows.values()].map(([left, right]) => right - left)
        const longest = Math.max(...widths)
        // A short word alone on a line reads like a mistake.
        const stubs = rows.size > 1 ? [...rows.values()].filter((row) => row[2] < 6).length : 0
        if (longest > width) continue
        const even = Math.min(...widths) / longest
        const inner = widths.length > 2 ? Math.min(...widths.slice(0, -1)) / longest : 1
        const score =
          (size / max) * 1.6 +
          Math.min(even, 0.6) +
          Math.min(inner, 0.6) -
          (widths.length > 3 ? 0.5 : 0) -
          stubs * 0.2
        if (!best || score > best.score) best = { score, size }
      }
      let size = best?.size || 34
      node.style.fontSize = `${size}px`
      const screen = node.closest('.ink-end-pitch, .ink-end-body')
      // Offsets, not scrollHeight: words still sliding in would count as overflow.
      const pad = screen ? getComputedStyle(screen) : {}
      const room = (parseFloat(pad.paddingTop) || 0) + (parseFloat(pad.paddingBottom) || 0)
      const tall = () => {
        const last = screen?.lastElementChild
        return (
          last &&
          last.offsetTop + last.offsetHeight - screen.firstElementChild.offsetTop > screen.clientHeight - room
        )
      }
      while (size > 30 && tall()) node.style.fontSize = `${(size -= 2)}px`
    }
    fit()
    document.fonts?.ready.then(fit)
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [text, max])
  return (
    <h1 ref={headingRef} tabIndex={-1} className="ink-end-big" aria-label={text}>
      <span ref={box} aria-hidden="true">
        {text.split(' ').map((word, i) => (
          <i key={i} style={{ animationDelay: `${at + i * 0.26}s` }}>
            {word}
          </i>
        ))}
      </span>
    </h1>
  )
}

function Question({ headingRef, lead, title, hint, children }) {
  return (
    <div className="ink-end-ask">
      {lead && <Say at={0.1}>{lead}</Say>}
      <h1 ref={headingRef} tabIndex={-1} className="ink-end-title">
        {title}
      </h1>
      {hint && <p className="ink-end-hint">{hint}</p>}
      <div className="ink-end-opts">{children}</div>
    </div>
  )
}

function Missed({ count }) {
  return (
    <div
      className={`ink-end-missed ${count > 200 ? 'is-many' : ''}`}
      role="img"
      aria-label={`${count} missed workouts`}
    >
      {Array.from({ length: count }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  )
}

function Photos({ headingRef, text, profile }) {
  const who = { Woman: 'woman', Man: 'man' }[profile.gender] || 'anyone'
  const age = profile.exactAge || 24
  const band = age >= 60 ? 60 : age >= 45 ? 45 : age >= 30 ? 30 : 18
  return (
    <>
      <Big text={text} max={46} at={0.2} headingRef={headingRef} />
      <div className="ink-end-photos">
        {[
          ['before', 'If you wait', 1.4],
          ['after', 'If you start', 2.4],
        ].map(([id, caption, at]) => {
          const src = picture(`${who}-${band}-${id}`)
          return (
            <figure key={id} className={`is-${id}`} style={{ animationDelay: `${at}s` }}>
              <div>{src ? <img src={src} alt={caption} /> : <span>Photo goes here</span>}</div>
              <figcaption>{caption}</figcaption>
            </figure>
          )
        })}
      </div>
      <p className="ink-end-note">AI pictures, not real customers</p>
    </>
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
        <Big text={story.pay.title} max={60} at={0.2} headingRef={headingRef} />
        <Say at={1.3}>{teen ? 'Get a parent for this part.' : story.pay.line}</Say>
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
          {teen ? 'My parent says yes' : yearly ? 'Start my free week' : `Subscribe for ${month.price}`}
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
  set,
  choose,
  headingRef,
  onPrimary,
  onNext,
  onBack,
  onExit,
  onSubscribe,
}) {
  const [told, setTold] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const story = endingStory(profile, today)
  const answers = { hide: [], ...profile.story }
  const answer = (patch) => ({ story: { ...answers, ...patch } })
  const pay = step === 'paywall-plans'
  const day = step === 'target-moment' ? bigDay(profile, today) : null
  const screen = pay
    ? leaving && story.leave
    : day
      ? { say: [day.place], big: day.hold, after: 'Hold on to that.' }
      : story[step]
  const theme = pay && leaving ? 'dark' : themeOf(step)
  const rise = step === 'end-free'
  const [starts, end] = pace([...(screen?.say || []), ...(screen?.list || []), ...(screen?.steps || [])])
  const said = screen?.say?.length || 0
  const next = (label, go = onPrimary) => (
    <button
      key="cta"
      type="button"
      className="ink-cta ink-end-cta"
      style={{ animationDelay: `${Math.min(end + 0.2, 8)}s` }}
      onClick={go}
    >
      {label}
    </button>
  )
  let body
  let foot = null
  // Teens can pick more than one reason and more than one person.
  const many = isTeen(profile)
  const list = (key) => [].concat(answers[key] ?? [])
  const toggle = (key, value) =>
    set(
      answer({
        [key]: list(key).includes(value) ? list(key).filter((x) => x !== value) : [...list(key), value],
      }),
    )
  const pickAll = (key, options) => {
    body = (
      <Question
        headingRef={headingRef}
        lead={story[step].lead}
        title={story[step].title}
        hint="Pick all that fit."
      >
        {options.map(([value, text]) => {
          const on = list(key).includes(value)
          return (
            <button
              key={value}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => toggle(key, value)}
            >
              {text}
              <span className="ink-end-box">{on && <Svg d={CHECK} size={14} width={3.6} />}</span>
            </button>
          )
        })}
      </Question>
    )
    foot = (
      <button type="button" className="ink-cta" disabled={!list(key).length} onClick={onPrimary}>
        Continue
      </button>
    )
  }
  if (step === 'end-why' && many)
    pickAll(
      'why',
      story[step].options.map(([text], i) => [i, text]),
    )
  else if (step === 'end-who' && many) pickAll('who', whoOptions(profile))
  else if (step === 'end-why')
    body = (
      <Question headingRef={headingRef} title={story[step].title}>
        {story[step].options.map(([text], i) => (
          <button key={text} type="button" onClick={() => choose(answer({ why: i }))}>
            {text}
          </button>
        ))}
      </Question>
    )
  else if (step === 'end-who')
    body = (
      <Question headingRef={headingRef} title={story[step].title}>
        {whoOptions(profile).map(([id, text]) => (
          <button key={id} type="button" onClick={() => choose(answer({ who: id }))}>
            {text}
          </button>
        ))}
      </Question>
    )
  else if (step === 'end-wear')
    body = (
      <Question headingRef={headingRef} title={story[step].title}>
        {story[step].options.map((text, i) => (
          <button key={text} type="button" onClick={() => choose(answer({ wear: i }))}>
            {text}
          </button>
        ))}
      </Question>
    )
  else if (step === 'end-hide') {
    body = (
      <Question
        headingRef={headingRef}
        lead="Be honest."
        title="What do you keep avoiding?"
        hint="Pick everything that’s true."
      >
        {story[step].options.map((text, i) => {
          const on = answers.hide.includes(i)
          return (
            <button
              key={text}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => set(answer({ hide: toggleAvoid(answers.hide, i) }))}
            >
              {text}
              <span className="ink-end-box">{on && <Svg d={CHECK} size={14} width={3.6} />}</span>
            </button>
          )
        })}
      </Question>
    )
    foot = (
      <button type="button" className="ink-cta" disabled={!answers.hide.length} onClick={onPrimary}>
        Continue
      </button>
    )
  } else if (step === 'end-long')
    body = (
      <Question headingRef={headingRef} title={story[step].title}>
        {LONG_OPTIONS.map(([id, text]) => (
          <button key={id} type="button" onClick={() => choose(answer({ long: id }))}>
            {text}
          </button>
        ))}
      </Question>
    )
  else if (pay && !leaving) body = <Paywall {...{ headingRef, profile, today, story, onSubscribe }} />
  else if (step === 'end-photos') {
    body = <Photos headingRef={headingRef} text={screen.big} profile={profile} />
    foot = next('Continue')
  } else if (screen) {
    body = (
      <>
        {screen.say.map((line, i) => (
          <Say key={line} at={starts[i]}>
            {line}
          </Say>
        ))}
        {screen.count && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="ink-end-count">
              {screen.count}
            </h1>
            <Say at={1.6}>workouts you never did.</Say>
            <Missed count={screen.count} />
          </>
        )}
        {screen.list && (
          <h1 ref={headingRef} tabIndex={-1} className="ink-end-list">
            {screen.list.map((line, i) => (
              <span key={line} style={{ animationDelay: `${starts[said + i]}s` }}>
                {line}
              </span>
            ))}
          </h1>
        )}
        {screen.steps && (
          <div className="ink-end-steps">
            {screen.steps.map((line, i) => (
              <p key={line} style={{ animationDelay: `${starts[said + i]}s` }}>
                {line}
              </p>
            ))}
          </div>
        )}
        {screen.big && <Big text={screen.big} at={end} headingRef={headingRef} />}
        {screen.after && <Say at={end + 1.6}>{screen.after}</Say>}
      </>
    )
    foot = pay ? (
      <>
        {next('Go back and start', () => setLeaving(false))}
        <button type="button" className="ink-link" onClick={onNext}>
          Leave
        </button>
      </>
    ) : (
      next(screen.cta || 'Continue')
    )
  }
  const key = leaving ? 'leave' : step
  const close = pay ? (isTeen(profile) || !story.leave ? onNext : () => setLeaving(true)) : onExit
  return (
    <div
      data-look={answersLook(profile).color}
      data-letters={answersLook(profile).letters}
      className={`ink ink-end ink-end--${theme} ${pay && !leaving ? 'ink-end--pay' : ''} ${told === key ? 'is-told' : ''}`}
    >
      {rise && <div key={key} className="ink-end-rise" aria-hidden="true" />}
      <div className="ink-frame">
        <div className="ink-head">
          {onBack || leaving ? (
            <button
              type="button"
              className="ink-round"
              aria-label="Back"
              onClick={leaving ? () => setLeaving(false) : onBack}
            >
              <Svg d="M15 5l-7 7 7 7" width={2.2} />
            </button>
          ) : (
            <span className="ink-spacer" />
          )}
          {close && !leaving ? (
            <button
              type="button"
              className={`ink-round ${pay ? '' : 'ink-round--ghost'}`}
              aria-label={pay ? 'Close' : 'Exit setup for testing'}
              onClick={close}
            >
              <Svg d="M6 6l12 12M18 6L6 18" size={pay ? 20 : 14} width={2.4} />
            </button>
          ) : (
            <span className="ink-spacer" />
          )}
        </div>
        {/* A tap anywhere shows the rest of the words: a shortcut, nothing depends on it. */}
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <div
          key={key}
          className={`ink-end-body ${screen?.options || pay ? '' : 'is-scene'}`}
          onClick={() => setTold(key)}
        >
          {body}
        </div>
        {foot && (
          <div key={`${key}-foot`} className="ink-foot">
            {foot}
          </div>
        )}
      </div>
    </div>
  )
}
