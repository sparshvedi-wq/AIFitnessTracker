// Small pieces the first-run (Ink) screens share.
export const CHECK = 'M5 12.5l4.5 4.5L19 7.5'
export const delay = (s) => ({ animationDelay: `${s}s` })
export const firstName = (name) => name.trim().split(' ')[0]

export function Svg({ d, size = 20, width = 2, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {[].concat(d).map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  )
}
export function Title({ headingRef, children, big = false, className = '', style }) {
  return (
    <h1 ref={headingRef} tabIndex={-1} className={`ink-title ${big ? 'ink-title--big' : ''} ${className}`} style={style}>
      {children}
    </h1>
  )
}
export function Option({ on, onClick, children, icon = null, ring = false, className = '' }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={`ink-opt ${on ? 'is-on' : ''} ${className}`} onClick={onClick}>
      {icon}
      {children}
      {ring && <span className="ink-ring" aria-hidden="true" />}
    </button>
  )
}
export function Text({ title, sub }) {
  return (
    <span className="ink-opt-text">
      {title}
      {sub && <small>{sub}</small>}
    </span>
  )
}
export function Kicker({ children, accent = false }) {
  return <p className={`ink-kicker ${accent ? 'ink-kicker--accent' : ''}`}>{children}</p>
}
