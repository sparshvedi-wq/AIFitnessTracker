// Draws the tally marks of the film before the paywall and moves them between
// scenes. Every mark is on its own spring, so a scene can change half way
// through the last one and nothing jumps. Drawing stops once all is still.
import { useEffect, useRef } from 'react'
import * as field from '../../lib/mark-field.js'

const CREAM = [244, 241, 234]
const BLUE = [122, 162, 255]
const PROPS = ['x', 'y', 'a', 'l', 'w', 'o', 'c']
const STEP = 1 / 240

// The finished chapters on the screen before, measured as it leaves.
let handoff = null
/** Remembers where the four struck groups were, so the film starts from them. */
export function rememberGroups(nodes) {
  const groups = [...nodes].map((node) => {
    const { left, top, width } = node.getBoundingClientRect()
    return { x: left, y: top, size: width }
  })
  handoff = groups.every((g) => g.size > 0) ? { groups, at: Date.now() } : null
}

/** Their name as letters to fill with marks: big, bold, and never clipped. */
function letters(text, box, count) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  const font = (size) => `800 ${size}px "Fraunces Variable", Georgia, serif`
  ctx.font = font(100)
  let size = Math.min(200, box.h * 0.62, (100 * box.w) / Math.max(1, ctx.measureText(text).width))
  ctx.font = font(size)
  // Letters are drawn wider at small sizes, so measure again at this one.
  size *= Math.min(1, (box.w - 4) / Math.max(1, ctx.measureText(text).width))
  ctx.font = font(size)
  const m = ctx.measureText(text)
  const pad = 2
  const width = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + pad * 2
  const height = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + pad * 2
  if (!(width > 8 && height > 8)) return null
  canvas.width = width
  canvas.height = height
  ctx.font = font(size)
  ctx.fillText(text, pad + m.actualBoundingBoxLeft, pad + m.actualBoundingBoxAscent)
  const { data } = ctx.getImageData(0, 0, width, height)
  const art = field.hatchToFit((x, y) => data[(y * width + x) * 4 + 3] > 110, width, height, count)
  return art.strokes.length ? { ...art, width, height } : null
}

export default function useMarkFilm({ canvas, stage, scene, pace, days, name, onCount }) {
  const film = useRef(null)
  const count = field.marksFor(pace)
  const total = pace * 52
  const counted = useRef(onCount)
  useEffect(() => {
    counted.current = onCount
  })

  useEffect(() => {
    const node = canvas.current
    const ctx = node.getContext('2d')
    if (!ctx) return undefined
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    const f = {
      marks: null,
      targets: null,
      frame: 0,
      last: 0,
      began: 0,
      timers: [],
      size: [0, 0],
      touch: null,
      still,
    }
    film.current = f

    function draw() {
      const ratio = Math.min(3, window.devicePixelRatio || 1)
      const [w, h] = f.size
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.lineCap = 'round'
      for (const m of f.marks) {
        if (m.o < 0.012 || m.l < 0.2) continue
        const c = Math.min(1, Math.max(0, m.c))
        // Marks lean with their own speed, like grass in wind.
        const lean = m.a + m.lean
        ctx.strokeStyle = `rgba(${CREAM.map((v, i) => Math.round(v + (BLUE[i] - v) * c)).join()},${Math.min(1, m.o)})`
        ctx.lineWidth = Math.max(0.6, m.w)
        ctx.beginPath()
        ctx.moveTo(m.x, m.y)
        ctx.lineTo(m.x + Math.sin(lean) * m.l, m.y - Math.cos(lean) * m.l)
        ctx.stroke()
      }
    }

    function tick(now) {
      const dt = Math.min(0.034, (now - (f.last || now)) / 1000)
      f.last = now
      const t = (now - f.began) / 1000
      let moving = false
      let landed = 0
      const steps = Math.max(1, Math.round(dt / STEP))
      const h = dt / steps
      for (let i = 0; i < f.marks.length; i++) {
        const m = f.marks[i]
        const to = f.targets[i]
        const waiting = t < to.d
        if (!waiting) {
          if (m.kick) {
            // A sideways push at the start bends each flight into an arc.
            m.vx -= (to.y - m.y) * m.kick
            m.vy += (to.x - m.x) * m.kick
            m.kick = 0
          }
          const k = m.k
          const damp = 2 * Math.sqrt(k) * 0.94
          for (let s = 0; s < steps; s++)
            for (const p of PROPS) {
              const v = 'v' + p
              let pull = k * (to[p] - m[p])
              // A finger parts the marks; they spring back behind it.
              if (f.touch && (p === 'x' || p === 'y')) {
                const dx = m.x - f.touch.x
                const dy = m.y - m.l / 2 - f.touch.y
                const near = Math.exp(-(dx * dx + dy * dy) / 2600)
                pull += (p === 'x' ? dx : dy) * near * 260
              }
              m[v] += (pull - damp * m[v]) * h
              m[p] += m[v] * h
            }
        }
        m.lean += (Math.max(-0.5, Math.min(0.5, m.vx * 0.0005)) - m.lean) * Math.min(1, dt * 14)
        if (to.o > 0.5 && m.o > 0.5 && !waiting) landed++
        if (waiting || f.touch || Math.abs(m.vx) + Math.abs(m.vy) > 1.2 || Math.abs(to.o - m.o) > 0.01 || Math.abs(to.l - m.l) > 0.3 || Math.abs(m.lean) > 0.002)
          moving = true
      }
      draw()
      counted.current?.(moving ? landed : null)
      f.frame = moving ? requestAnimationFrame(tick) : 0
      if (!moving) f.last = 0
    }
    f.run = () => {
      if (!f.frame) {
        f.last = 0
        f.frame = requestAnimationFrame(tick)
      }
    }
    f.draw = draw
    f.fit = () => {
      const ratio = Math.min(3, window.devicePixelRatio || 1)
      const { clientWidth: w, clientHeight: h } = node
      if (f.size[0] === w && f.size[1] === h) return
      f.size = [w, h]
      node.width = Math.round(w * ratio)
      node.height = Math.round(h * ratio)
    }
    f.go = (targets, { snap = false, kick = 0 } = {}) => {
      f.targets = targets
      f.began = performance.now()
      if (snap || still.matches || !f.marks) {
        f.marks = targets.map((to, i) => ({
          ...Object.fromEntries(PROPS.flatMap((p) => [[p, to[p]], ['v' + p, 0]])),
          // A little difference between springs keeps the crowd from moving as one.
          k: 62 + ((i * 37) % 29),
          lean: 0,
          kick: 0,
        }))
        draw()
        counted.current?.(null)
        return
      }
      f.marks.forEach((m, i) => {
        m.kick = (i % 2 ? 1 : -1) * kick
      })
      f.run()
    }
    return () => {
      cancelAnimationFrame(f.frame)
      f.timers.forEach(clearTimeout)
      film.current = null
    }
  }, [canvas])

  useEffect(() => {
    const f = film.current
    if (!f) return undefined
    const box = () => {
      const frame = canvas.current.getBoundingClientRect()
      const r = stage.current.getBoundingClientRect()
      return { x: r.left - frame.left, y: r.top - frame.top, w: r.width, h: r.height }
    }
    const lay = (id) => {
      const ctx = { count, total, pace, days, box: box() }
      if (id === 'name') {
        const art = letters(name || 'You', ctx.box, count) || letters('You', ctx.box, count)
        return art ? field.name({ ...ctx, art }) : field.year(ctx)
      }
      if (id === 'fading') return field.weeks({ ...ctx, fading: true })
      return field[id](ctx)
    }
    f.fit()
    f.touch = null
    const first = !f.marks
    if (first) {
      const start = scene === 'one' && handoff && Date.now() - handoff.at < 1500 ? field.fromGroups(handoff.groups, count) : null
      if (start) f.go(start, { snap: true })
      else if (scene === 'one') {
        // Written from the top down, like a pen.
        const targets = lay('one')
        f.go(targets.map((m) => ({ ...m, y: m.y - m.l, l: 0, o: 0 })), { snap: true })
      } else f.go(lay(scene), { snap: true })
    }
    const to = (id, options) => {
      const targets = lay(id)
      f.lastScene = id
      f.go(['name', 'seven'].includes(id) ? field.matchByX(f.marks, targets) : targets, options)
    }
    if (scene === 'weeks') {
      to('fading', { kick: 0.5 })
      if (f.still.matches) to('weeks')
      else f.timers.push(setTimeout(() => to('weeks'), 2100))
    } else to(scene, { kick: scene === 'name' ? 1.5 : scene === 'year' ? 1 : 0.4 })

    // Turning the phone or a toolbar sliding away settles onto the new layout.
    const observer = new ResizeObserver(() => {
      const [w, h] = f.size
      const node = canvas.current
      if (!node || (node.clientWidth === w && Math.abs(node.clientHeight - h) < 2)) return
      f.fit()
      to(f.lastScene, { snap: true })
    })
    observer.observe(canvas.current)
    const timers = f.timers
    return () => {
      observer.disconnect()
      timers.splice(0).forEach(clearTimeout)
    }
    // Their answers don't change while the film plays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene])

  return {
    onPointerMove: (e) => {
      const f = film.current
      if (!f?.marks || f.still.matches || !['name', 'year'].includes(scene)) return
      const r = canvas.current.getBoundingClientRect()
      f.touch = { x: e.clientX - r.left, y: e.clientY - r.top }
      f.run()
    },
    onPointerLeave: () => {
      if (film.current) film.current.touch = null
    },
    onPointerUp: () => {
      if (film.current) film.current.touch = null
    },
    onPointerCancel: () => {
      if (film.current) film.current.touch = null
    },
  }
}
