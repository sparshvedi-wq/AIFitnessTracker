import { useEffect, useLayoutEffect, useRef } from 'react'
import { TRIAL_INTRO_STEPS } from '../../lib/onboarding.js'
import Icon from '../Icon.jsx'
import './ink-trial-intro.css'

const GOAL_HEADLINES = {
  'Build muscle': 'Build the muscle you came here for.',
  'Get stronger': 'Make today’s heavy feel lighter.',
  'General fitness': 'Feel fitter outside the gym, too.',
  'Lose weight': 'Keep getting stronger along the way.',
}
const INPUTS = [
  ['dumbbell', 'Exercise history'],
  ['progress', 'Weight history'],
  ['sliders', 'Training preferences'],
  ['today', 'Logged workouts'],
]
const SWAP_MS = 465
const LAND_MS = 452
const FLY_MS = 430
const INK_REVEAL = 'cubic-bezier(.2,.72,.26,1)'
const FIRST_SLASH_ANGLE = -45
const TALLY_SLASH_ANGLE = (Math.atan2(-48, 108) * 180) / Math.PI
const TALLY_STROKES = 'M15 13v70m25-70v70m25-70v70m25-70v70'
const TALLY_SLASH = 'M5 75 113 27'

function Mark({ className, crossed = true, svgRef }) {
  return (
    <svg className={className} ref={svgRef} viewBox="0 0 124 96" fill="none" aria-hidden="true">
      <path d={TALLY_STROKES} stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
      {crossed && <path d={TALLY_SLASH} stroke="rgb(var(--accent))" strokeWidth="9" strokeLinecap="round" />}
    </svg>
  )
}

function drawTallyStroke(ctx, index, layout) {
  const group = Math.floor(index / 5)
  const stroke = index % 5
  const x = layout.gap + (group % layout.columns) * layout.cellWidth
  const y = (Math.floor(group / layout.columns) + 0.5) * layout.cellHeight
  const spread = Math.min(layout.cellWidth * 0.2, 6)
  const reach = Math.min(layout.cellHeight * 0.29, 14)
  ctx.beginPath()
  if (stroke === 4) {
    ctx.moveTo(x - spread * 0.55, y + reach * 0.68)
    ctx.lineTo(x + spread * 3.55, y - reach * 0.68)
  } else {
    ctx.moveTo(x + stroke * spread, y - reach)
    ctx.lineTo(x + stroke * spread, y + reach)
  }
  ctx.stroke()
}

function Year({ total, headingRef }) {
  const paper = useRef(null)
  const number = useRef(null)
  useEffect(() => {
    const canvas = paper.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const groups = Math.ceil(total / 5)
    const columns = Math.max(4, Math.ceil(Math.sqrt(groups * 1.05)))
    const rows = Math.ceil(groups / columns)
    let layout
    let frame
    let count = 0
    let start
    const inks = getComputedStyle(canvas)

    function draw(from, to, faint = false) {
      for (let i = from; i < to; i++) {
        const token = faint ? '--outline' : i % 5 === 4 ? '--accent' : '--ink'
        ctx.strokeStyle = 'rgb(' + inks.getPropertyValue(token).trim() + ')'
        drawTallyStroke(ctx, i, layout)
      }
    }

    function fit() {
      const { clientWidth: width, clientHeight: height } = canvas
      if (!width || !height) return
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.ceil(width * ratio)
      canvas.height = Math.ceil(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      const cellWidth = width / columns
      layout = { columns, cellWidth, cellHeight: height / rows, gap: cellWidth * 0.18 }
      ctx.lineWidth = Math.min(3, cellWidth * 0.085)
      ctx.lineCap = 'round'
      ctx.globalAlpha = 0.38
      draw(0, total, true)
      ctx.globalAlpha = 1
      draw(0, count)
    }

    function ink(time) {
      start ??= time
      const progress = reduced.matches ? 1 : Math.min((time - start) / 1430, 1)
      const next = Math.floor(total * (1 - (1 - progress) ** 1.38))
      if (layout && next > count) {
        draw(count, next)
        count = next
        number.current.textContent = String(count)
      }
      if (progress < 1 || !layout) frame = requestAnimationFrame(ink)
    }

    fit()
    if (reduced.matches) ink(performance.now())
    else frame = requestAnimationFrame(ink)
    const observer = new ResizeObserver(fit)
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [total])

  return (
    <>
      <h1 ref={headingRef} tabIndex={-1} className="ink-title ink-bridge-year" aria-label={`${total} sessions a year`}>
        <strong ref={number} aria-hidden="true">0</strong> sessions a year
      </h1>
      <div className="ink-bridge-year-field" aria-hidden="true">
        <canvas ref={paper} />
      </div>
      <p className="ink-bridge-caption">Tally plans every single one.</p>
    </>
  )
}

function Learn({ headingRef }) {
  return (
    <>
      <h1 ref={headingRef} tabIndex={-1} className="ink-title">Your next session learns from this one.</h1>
      <div className="ink-bridge-learn-card">
        <div><Icon name="check" size={18} />You log what you finish.</div>
        <div><span aria-hidden="true">↗</span>Tally adjusts what comes next.</div>
      </div>
    </>
  )
}

function positionOf(element, frame) {
  const box = element.getBoundingClientRect()
  return { x: box.left - frame.left, y: box.top - frame.top, width: box.width, height: box.height }
}

function slashTransform(x, y, angle, widthScale = 1, heightScale = 1) {
  return `translate3d(${x}px,${y}px,0) rotate(${angle}deg) scale(${widthScale},${heightScale})`
}

function useIntroMotion(index, refs) {
  const previousIndex = useRef(index)
  useLayoutEffect(() => {
    const previous = previousIndex.current
    previousIndex.current = index
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !refs.frame.current.animate)
      return undefined

    const { frame, body, left, right, parked, small, hero, copy, button, slash, flyingMark, departing } =
      Object.fromEntries(Object.entries(refs).map(([key, ref]) => [key, ref.current]))
    const root = frame.getBoundingClientRect()
    const active = []
    const play = (node, frames, options) => {
      const motion = node.animate(frames, options)
      active.push(motion)
      return motion
    }
    const concealUntil = (node, delay) =>
      play(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay, fill: 'backwards' })

    function anchor(page) {
      const target = positionOf(page % 2 === 0 ? right : left, root)
      return { x: target.x + target.width / 2, y: target.y + target.height / 2 }
    }

    if (previous < 4 && index < 4 && previous !== index) {
      const from = anchor(previous)
      const to = anchor(index)
      const direction = Math.sign(to.x - from.x)
      concealUntil(parked, SWAP_MS)
      play(slash, [
        { opacity: 1, transform: slashTransform(from.x, from.y, FIRST_SLASH_ANGLE) },
        { opacity: 1, offset: 0.46, transform: slashTransform(
          (from.x + to.x) / 2, (from.y + to.y) / 2 - 12, FIRST_SLASH_ANGLE + direction * 17, 1.19,
        ) },
        { opacity: 1, transform: slashTransform(to.x, to.y, FIRST_SLASH_ANGLE) },
      ], { duration: SWAP_MS, easing: INK_REVEAL })
    }

    if (previous === 3 && index === 4) {
      const from = anchor(3)
      const smallBox = positionOf(small, root)
      const heroBox = positionOf(hero, root)
      const ratio = smallBox.width / heroBox.width
      flyingMark.style.width = `${heroBox.width}px`
      const drawAt = {
        x: smallBox.x + (59 / 124) * smallBox.width,
        y: smallBox.y + (51 / 96) * smallBox.height,
      }
      const parkedSlash = slashTransform(drawAt.x, drawAt.y, TALLY_SLASH_ANGLE, 1.33, 0.79)
      play(slash, [
        { opacity: 1, transform: slashTransform(from.x, from.y, FIRST_SLASH_ANGLE) },
        { opacity: 1, offset: 0.48, transform: slashTransform(
          (from.x + drawAt.x) / 2, (from.y + drawAt.y) / 2 - 11, -29, 1.24,
        ) },
        { opacity: 1, offset: 0.88, transform: parkedSlash },
        { opacity: 1, transform: parkedSlash },
      ], { duration: LAND_MS, easing: INK_REVEAL })
      play(small, [{ opacity: 1 }, { opacity: 0 }], { duration: LAND_MS, easing: 'steps(1,end)' })
      play(departing, [
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 1, offset: 0.61, transform: 'translateY(0)' },
        { opacity: 0, transform: 'translateY(-5px)' },
      ], { duration: LAND_MS, easing: 'linear' })
      const heroDelay = LAND_MS + FLY_MS
      concealUntil(hero, heroDelay)
      play(flyingMark, [
        { opacity: 1, transform: `translate3d(${smallBox.x}px,${smallBox.y}px,0) scale(${ratio})` },
        { opacity: 1, transform: `translate3d(${heroBox.x}px,${heroBox.y}px,0) scale(1)` },
      ], { duration: FLY_MS, delay: LAND_MS, easing: 'cubic-bezier(.4,0,.2,1)' })
      play(copy, [
        { opacity: 0, transform: 'translateY(10px)', clipPath: 'polygon(0 0,100% 0,100% 0,0 25%)' },
        { opacity: 1, transform: 'translateY(0)', clipPath: 'polygon(0 0,100% 0,100% 100%,0 100%)' },
      ], { duration: 350, delay: heroDelay - 10, fill: 'backwards', easing: INK_REVEAL })
      button.disabled = true
      const action = play(button, [{ opacity: 0 }, { opacity: 1 }], {
        duration: 185, delay: heroDelay + 133, fill: 'backwards', easing: INK_REVEAL,
      })
      action.onfinish = () => { button.disabled = false }
    } else if (index !== previous) {
      play(body, [
        { opacity: 0.48, transform: `translate3d(${index > previous ? 8 : -8}px,4px,0)` },
        { opacity: 1, transform: 'translate3d(0,0,0)' },
      ], { duration: 320, easing: INK_REVEAL })
    }

    function cancel() {
      for (const motion of active) motion.cancel()
      button.disabled = false
    }
    window.addEventListener('resize', cancel, { once: true })
    return () => {
      window.removeEventListener('resize', cancel)
      cancel()
    }
  }, [index, refs])
}

export default function InkTrialIntro({ step, profile, headingRef, goalMode, weeklyGoal, onPrimary, onBack, onExit }) {
  const index = TRIAL_INTRO_STEPS.indexOf(step)
  const refsHolder = useRef(null)
  if (!refsHolder.current) {
    refsHolder.current = Object.fromEntries(
      ['frame', 'body', 'left', 'right', 'parked', 'small', 'hero', 'copy', 'button', 'slash', 'flyingMark', 'departing']
        .map(key => [key, { current: null }]),
    )
  }
  const refs = refsHolder.current
  useIntroMotion(index, refs)
  const pace = goalMode === 'target' && Number.isInteger(weeklyGoal) && weeklyGoal >= 1 && weeklyGoal <= 7
    ? weeklyGoal
    : 3
  const headline = GOAL_HEADLINES[profile.goal] || GOAL_HEADLINES['General fitness']

  return (
    <div className="ink">
      <div className="ink-frame ink-bridge" data-trial-intro={step} ref={refs.frame}>
        <div className="ink-head ink-bridge-head">
          {onBack ? (
            <button type="button" className="ink-round" aria-label="Back" onClick={onBack}>
              <Icon name="chevronLeft" size={20} />
            </button>
          ) : <span className="ink-spacer" />}
          <div className="ink-bridge-wordmark" aria-label="Tally">
            tally
            <span ref={refs.left} className="ink-bridge-anchor is-left" aria-hidden="true" />
            <span ref={refs.right} className="ink-bridge-anchor is-right" aria-hidden="true" />
            <span
              ref={refs.parked}
              className={`ink-bridge-anchor ${index % 2 === 0 ? 'is-right' : 'is-left'} ${index < 4 ? 'is-parked' : ''}`}
              aria-hidden="true"
            />
          </div>
          <div className="ink-bridge-end">
            <Mark svgRef={refs.small} className={`ink-bridge-counter ${index === 3 ? 'is-visible' : ''}`} crossed={false} />
            {onExit && (
              <button type="button" className="ink-round ink-round--ghost" aria-label="Exit setup for testing" onClick={onExit}>
                <Icon name="x" size={14} />
              </button>
            )}
          </div>
        </div>
        <div className="ink-body ink-bridge-body">
          <div key={step} className="ink-bridge-content" ref={refs.body}>
            {index === 0 && <Year total={pace * 52} headingRef={headingRef} />}
            {index === 1 && (
              <>
                <h1 ref={headingRef} tabIndex={-1} className="ink-title">What shapes your workouts</h1>
                <ul className="ink-bridge-inputs">
                  {INPUTS.map(([icon, label]) => (
                    <li key={label}><span><Icon name={icon} size={19} /></span>{label}</li>
                  ))}
                </ul>
              </>
            )}
            {index === 2 && (
              <div className="ink-bridge-flex">
                <h1 ref={headingRef} tabIndex={-1} className="ink-title">Plans change.<br />Keep moving.</h1>
                <div className="ink-bridge-places" aria-label="Example training locations">
                  <div><span>Today</span><b>Gym</b></div>
                  <div><span>Next time</span><b>Home</b></div>
                </div>
              </div>
            )}
            {index === 3 && <Learn headingRef={headingRef} />}
            {index === 4 && (
              <div className="ink-bridge-endplate">
                <Mark className="ink-bridge-hero" svgRef={refs.hero} />
                <div className="ink-bridge-copy" ref={refs.copy}>
                  <h1 ref={headingRef} tabIndex={-1} className="ink-title">{headline}</h1>
                  <p>It starts with one session.</p>
                </div>
              </div>
            )}
          </div>
          {index === 4 && <div className="ink-bridge-departing" ref={refs.departing} aria-hidden="true"><Learn /></div>}
        </div>
        <div className="ink-foot">
          <button ref={refs.button} type="button" className="ink-cta" onClick={onPrimary}>
            {index === 4 ? 'See trial details' : 'Continue'}
          </button>
        </div>
        <span className="ink-bridge-flight-slash" ref={refs.slash} aria-hidden="true" />
        <div className="ink-bridge-flight-mark" ref={refs.flyingMark} aria-hidden="true"><Mark /></div>
      </div>
    </div>
  )
}

