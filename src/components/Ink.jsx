// Shared pieces of the Ink look: the logo, section headings, charts and
// small controls.

import { useEffect, useRef, useState } from 'react'

// The hand-drawn tally mark: four strokes and an accent slash.
export function TallyLogo({ width = 30, className = '' }) {
  return (
    <svg
      width={width}
      height={(width * 22) / 28}
      viewBox="0 0 28 22"
      className={className}
      aria-label="Tally"
      role="img"
    >
      <path
        d="M5 3c.4 5 .2 11-.3 16M11 2c.3 6 .1 12-.2 17M17 3c.2 5 .3 11 0 16M23 2c.3 6 0 12-.3 17"
        fill="none"
        stroke="rgb(var(--ink))"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M1 15c8-3 17-7 26-11"
        fill="none"
        stroke="rgb(var(--accent))"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

// Measure an element's width so SVG charts can fill it exactly.
function useWidth() {
  const ref = useRef(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

// Smooth line with horizontal tangents at each point.
function smoothPath(xs, ys) {
  let d = `M${xs[0]} ${ys[0]}`
  for (let i = 1; i < xs.length; i++) {
    const cx = (xs[i - 1] + xs[i]) / 2
    d += ` C ${cx} ${ys[i - 1]}, ${cx} ${ys[i]}, ${xs[i]} ${ys[i]}`
  }
  return d
}

let gradId = 0

// Line chart that fills its container. `values` oldest first.
export function LineChart({
  values,
  height = 110,
  min,
  max,
  fill = true,
  dotFill = 'rgb(var(--surface))',
  pad = 8,
  // The smallest range the chart's height may stand for. Without it a line
  // always runs from the bottom to the top, so a 5 lb change looks like a leap.
  minSpan = 0,
  // For tiny charts: the line alone, a little thicker.
  dotless = false,
}) {
  const [ref, w] = useWidth()
  const [id] = useState(() => `fade${gradId++}`)
  let lo = min ?? Math.min(...values)
  let hi = max ?? Math.max(...values)
  if (hi - lo < minSpan) {
    const middle = (hi + lo) / 2
    lo = min ?? middle - minSpan / 2
    hi = max ?? middle + minSpan / 2
  }
  const span = hi - lo || 1
  let svg = null
  if (w > 0 && values.length > 1) {
    const xs = values.map((_, i) => pad + (i * (w - pad * 2)) / (values.length - 1))
    const ys = values.map((v) => pad + (1 - (v - lo) / span) * (height - pad * 2))
    const line = smoothPath(xs, ys)
    const area = `${line} L ${xs[xs.length - 1]} ${height} L ${xs[0]} ${height} Z`
    svg = (
      <svg width={w} height={height} aria-hidden="true" className="block">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgb(var(--accent))" stopOpacity="0.28" />
            <stop offset="1" stopColor="rgb(var(--accent))" stopOpacity="0" />
          </linearGradient>
        </defs>
        {fill && <path d={area} fill={`url(#${id})`} />}
        <path d={line} fill="none" stroke="rgb(var(--accent))" strokeWidth={dotless ? 4 : 2.5} strokeLinecap="round" />
        {!dotless && (
          <circle
            cx={xs[xs.length - 1]}
            cy={ys[ys.length - 1]}
            r="5.5"
            fill={dotFill}
            stroke="rgb(var(--ink))"
            strokeWidth="2.2"
          />
        )}
      </svg>
    )
  }
  return (
    <div ref={ref} style={{ height }}>
      {svg}
    </div>
  )
}

// Weekday tile: short day over the date number.
export function DateTile({ date }) {
  const d = new Date(`${date}T12:00:00`)
  return (
    <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[14px] bg-surface2 leading-none">
      <span className="text-[11px] font-medium text-muted">
        {d.toLocaleDateString(undefined, { weekday: 'short' })}
      </span>
      <span className="num mt-[3px] text-[18px] text-ink">{d.getDate()}</span>
    </span>
  )
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="relative h-11 w-12 shrink-0 rounded-full"
    >
      <span
        className={`absolute inset-x-0 top-2 h-7 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-outline'}`}
      />
      <span
        className={`absolute top-2.5 h-6 w-6 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.28)] transition-[left] ${checked ? 'left-[22px]' : 'left-0.5'}`}
      />
    </button>
  )
}

// One choice from a short list. Announced as a radio group.
export function Segmented({ label, options, value, onChange, className = '' }) {
  return (
    <div className={`segmented ${className}`} role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          className={`segment ${value === v ? 'segment-active' : ''}`}
          onClick={() => onChange(v)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

// One tally group: four strokes and the strike that closes it. `n` strokes are
// drawn (1–5); the newest `fresh` of them draw themselves in.
function TallyGroup({ n, firstIndex, firstFresh }) {
  const width = n < 5 ? n * 6.5 + 6 : 32
  return (
    <svg viewBox={`-3 0 ${width} 36`} width={(width / 36) * 48} height="48" className="tally-row-group">
      {Array.from({ length: n }, (_, slot) => {
        const i = firstIndex + slot
        const isFresh = i >= firstFresh
        return (
          <path
            key={`${slot}-${isFresh ? 'fresh' : 'set'}`}
            d={slot === 4 ? 'M-1 30L26 5' : `M${3 + slot * 6.5} 3V33`}
            pathLength="1"
            className={isFresh ? 'tally-stroke is-fresh' : 'tally-stroke'}
            style={isFresh ? { animationDelay: `${(i - firstFresh) * 140 + 220}ms` } : undefined}
          />
        )
      })}
    </svg>
  )
}

// The latest marks in a row. The number above carries the full count, so only
// the most recent groups are drawn.
export function TallyRow({ count, fresh = 0, groups: most = 4 }) {
  const groups = Math.ceil(count / 5)
  const from = Math.max(0, groups - most)
  const firstFresh = count - Math.min(fresh, count)
  return (
    <span className="tally-row" aria-hidden="true">
      {Array.from({ length: groups - from }, (_, k) => {
        const group = from + k
        return (
          <TallyGroup
            key={group}
            n={Math.min(5, count - group * 5)}
            firstIndex={group * 5}
            firstFresh={firstFresh}
          />
        )
      })}
    </span>
  )
}

