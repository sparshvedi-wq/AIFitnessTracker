// Small shared pieces for the workout screens.
// (Typed set numbers live in SetControls.jsx, which keeps a decimal comma.)

export { Toggle } from '../Ink.jsx'

// Circular countdown. `progress` runs from 1 (full) to 0 (empty).
export function TimerRing({ progress, size = 220, stroke = 12, color = 'rgb(var(--accent))', children }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const p = Math.max(0, Math.min(1, progress))
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgb(var(--ink) / 0.09)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          style={{ transition: 'stroke-dashoffset 0.25s linear' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}

// Muscle tags stay monochrome: color is saved for data and the volt accent.
export function MuscleTag({ muscle }) {
  return <span className="tag">{muscle}</span>
}
