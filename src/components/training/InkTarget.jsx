// Their exact age, the date they're doing this for, and what's happening then.
// The ending before the paywall uses all three.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import useFreshTapGuard from '../useFreshTapGuard.js'
import {
  AGE_BANDS,
  TARGET_OPTIONS,
  ageChoices,
  chosenBand,
  eventOf,
  eventOptions,
  targetQuestion,
} from '../../lib/ending.js'
import { Kicker, Option, Text, Title } from './ink-kit.jsx'

const ROW = 60

export function Age({ headingRef, profile, pickAge, checkingAge }) {
  const band = chosenBand(profile)
  // Under 13 locks the app on this phone, so a tap alone isn't enough: they
  // confirm it first. The question stays neutral, as an age screen should.
  const [asking, setAsking] = useState(false)
  const askRef = useRef(null)
  const fresh = useFreshTapGuard(asking)
  useEffect(() => {
    if (asking) askRef.current?.focus()
  }, [asking])
  if (asking)
    return (
      <>
        <Kicker>You</Kicker>
        <Title headingRef={headingRef}>How old are you?</Title>
        <div className="ink-ageask ink-rise" role="group" aria-labelledby="ink-ageask-q">
          <p id="ink-ageask-q" ref={askRef} tabIndex={-1} className="ink-ageask-q">
            You picked Under 13.
          </p>
          <p className="ink-ageask-sub">Is that right?</p>
          <button
            type="button"
            className="ink-cta ink-ageask-yes"
            disabled={checkingAge}
            onClick={fresh(() => pickAge('under-13', 'under-13'))}
          >
            Yes, I’m under 13
          </button>
          <button type="button" className="ink-link" disabled={checkingAge} onClick={() => setAsking(false)}>
            No, go back
          </button>
        </div>
      </>
    )
  return (
    <>
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>How old are you?</Title>
      <fieldset disabled={checkingAge} style={{ border: 0, margin: 0, padding: 0 }}>
        <div className="ink-opts ink-opts--two" role="radiogroup" aria-label="Age group">
          {AGE_BANDS.map(([id, label, group]) => (
            <Option
              key={id}
              on={band === id}
              onClick={() => (group === 'under-13' ? setAsking(true) : pickAge(group, id))}
            >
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
      <p className="ink-hint">
        So your first week starts at the right pace. AI features are for adults only.
      </p>
    </>
  )
}

/** A wheel of ages inside the range they just picked. */
export function ExactAge({ headingRef, profile, set }) {
  const ages = ageChoices(profile)
  const value = ages.includes(profile.exactAge) ? profile.exactAge : ages[Math.floor(ages.length / 2)]
  const wheel = useRef(null)
  const timer = useRef(null)
  const pick = (age) => age !== profile.exactAge && set({ exactAge: age })
  const roll = (age, behavior = 'smooth') =>
    wheel.current.scrollTo({ top: ages.indexOf(age) * ROW, behavior })
  const start = useRef({ value, set })
  useLayoutEffect(() => {
    wheel.current.scrollTop = ages.indexOf(start.current.value) * ROW
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only where the wheel starts
  }, [])
  // Whatever the wheel shows is the answer, even if they never touch it.
  useEffect(() => {
    start.current.set({ exactAge: start.current.value })
    return () => clearTimeout(timer.current)
  }, [])
  const onKeyDown = (e) => {
    const by = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }[e.key]
    if (!by) return
    e.preventDefault()
    const next = ages[Math.max(0, Math.min(ages.length - 1, ages.indexOf(value) + by))]
    pick(next)
    roll(next, 'auto')
  }
  return (
    <>
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>And your exact age?</Title>
      <div className="ink-wheel">
        <div
          ref={wheel}
          role="spinbutton"
          tabIndex={0}
          aria-label="Age"
          aria-valuenow={value}
          aria-valuemin={ages[0]}
          aria-valuemax={ages.at(-1)}
          onKeyDown={onKeyDown}
          onScroll={(e) => {
            const at = Math.round(e.currentTarget.scrollTop / ROW)
            clearTimeout(timer.current)
            timer.current = setTimeout(() => pick(ages[Math.max(0, Math.min(ages.length - 1, at))]), 90)
          }}
        >
          {ages.map((age) => (
            <button
              key={age}
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              className={age === value ? 'is-on' : ''}
              // A tap is the answer at once: the wheel only settles on it
              // after the scroll ends, and Continue may come first.
              onClick={() => {
                pick(age)
                roll(age)
              }}
            >
              {age}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}

export function Target({ headingRef, profile, set }) {
  return (
    <>
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>{targetQuestion(profile)}</Title>
      <div className="ink-opts" role="radiogroup" aria-label="When">
        {TARGET_OPTIONS.map(([id, label]) => (
          <Option key={id} ring on={profile.targetBy === id} onClick={() => set({ targetBy: id })}>
            <Text title={label} />
          </Option>
        ))}
      </div>
    </>
  )
}

/** What the event could be depends on their age. */
export function TargetEvent({ headingRef, profile, set }) {
  const value = eventOf(profile)?.[0]
  return (
    <>
      <Kicker>You</Kicker>
      <Title headingRef={headingRef}>What are you getting ready for?</Title>
      <div className="ink-opts" role="radiogroup" aria-label="Event">
        {eventOptions(profile).map(([id, label]) => (
          <Option key={id} ring on={value === id} onClick={() => set({ targetEvent: id })}>
            <Text title={label} />
          </Option>
        ))}
      </div>
    </>
  )
}
