// Signing the plan: a real signature, drawn with a finger. The line gets
// thinner as the finger speeds up, the way a pen does. It is never saved.
import { useEffect, useRef, useState } from 'react'
import { numberWord } from '../../lib/onboarding-ink.js'
import { inlineLabel } from '../../lib/date.js'
import { Title } from './ink-kit.jsx'

const WHEN = { now: 'my first workout is right now', later: 'my first workout is later today', unsure: 'I’ll pick my first workout soon' }
const ENOUGH = 90 // pixels of ink before it counts as a signature

export default function Sign({ headingRef, profile, name, goalMode, weeklyGoal, today, set, onNext }) {
  const canvas = useRef(null)
  const pen = useRef(null)
  const drawn = useRef(0)
  const [ready, setReady] = useState(false)
  const [marked, setMarked] = useState(false)
  useEffect(() => {
    const node = canvas.current
    const scale = window.devicePixelRatio || 1
    node.width = node.clientWidth * scale
    node.height = node.clientHeight * scale
    const ctx = node.getContext('2d')
    ctx.scale(scale, scale)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = getComputedStyle(node).color
  }, [])
  const point = (e) => {
    const box = canvas.current.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top, t: e.timeStamp }
  }
  const down = (e) => {
    if (!e.isPrimary || e.button > 0) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const p = point(e)
    pen.current = { last: p, mid: p, width: 2.6 }
    setMarked(true)
  }
  const move = (e) => {
    if (!pen.current || !e.isPrimary) return
    const ctx = canvas.current.getContext('2d')
    // Every point the screen felt, not only one a frame, so curves stay round.
    const events = e.nativeEvent.getCoalescedEvents?.() || []
    for (const event of events.length ? events : [e]) {
      const { last, mid, width } = pen.current
      const p = point(event)
      const far = Math.hypot(p.x - last.x, p.y - last.y)
      if (far < 1) continue
      const speed = far / Math.max(1, p.t - last.t)
      const next = width + (Math.max(1.3, 3.6 - speed * 1.5) - width) * 0.3
      const to = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 }
      ctx.lineWidth = next
      ctx.beginPath()
      ctx.moveTo(mid.x, mid.y)
      ctx.quadraticCurveTo(last.x, last.y, to.x, to.y)
      ctx.stroke()
      pen.current = { last: p, mid: to, width: next }
      drawn.current += far
    }
    if (drawn.current > ENOUGH) setReady(true)
  }
  const up = () => {
    pen.current = null
  }
  const clear = () => {
    const ctx = canvas.current.getContext('2d')
    ctx.clearRect(0, 0, canvas.current.width, canvas.current.height)
    drawn.current = 0
    setReady(false)
    setMarked(false)
  }
  const leave = (signed) => {
    set({ firstSession: profile.firstSession || 'later', ...(signed ? { commitment: 'very' } : {}) })
    if (signed) navigator.vibrate?.(20)
    onNext()
  }
  const goal = { 'Build muscle': 'build muscle', 'Get stronger': 'get stronger', 'Lose weight': 'lose weight' }[profile.goal] || 'feel fitter'
  const often = goalMode === 'target' ? `${numberWord(weeklyGoal)} ${{ morning: 'mornings', midday: 'lunchtimes', evening: 'evenings' }[profile.trainingTime] || 'days'} a week` : 'whenever I’m free'
  return (
    <>
      <Title headingRef={headingRef} style={{ marginTop: 26 }}>
        Sign your plan.
      </Title>
      <p className="ink-sign-words">
        I’ll train {often} to {goal}, and {WHEN[profile.firstSession] || WHEN.later}.
      </p>
      <div style={{ flex: 1 }} />
      <div className="ink-sign">
        <canvas ref={canvas} role="img" aria-label="Sign here with your finger" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        {!marked && <span aria-hidden="true">Sign here</span>}
        {marked && (
          <button type="button" onClick={clear}>
            Clear
          </button>
        )}
      </div>
      <p className="ink-sign-foot">
        <span>{name.trim()}</span>
        <span>{inlineLabel(today).replace(/^t/, 'T')}</span>
      </p>
      <div className="ink-foot" style={{ marginTop: 18 }}>
        <button type="button" className="ink-cta" disabled={!ready} onClick={() => leave(true)}>
          Done
        </button>
        <button type="button" className="ink-link" onClick={() => leave(false)}>
          Skip signing
        </button>
      </div>
    </>
  )
}
