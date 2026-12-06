// How each body area compares with the rest of this person's own lifts.
// Longer bar, stronger area. Plans already add work for the ones behind.

export default function StrengthBalance({ balance, className = '' }) {
  if (!balance) return null
  const measured = balance.areas.filter((a) => a.status !== 'unknown')
  const behind = measured.filter((a) => a.status === 'behind').map((a) => a.id.toLowerCase())
  if (measured.length < 2)
    return <p className={`text-[17px] font-semibold text-muted ${className}`}>This fills in as you train.</p>
  return (
    <div className={className}>
      <ul className="space-y-4">
        {measured.map((a) => (
          <li key={a.id} className="muscle-row">
            <span>{a.id}</span>
            <span className="muscle-bar" aria-hidden="true">
              <u style={{ width: `${Math.max(16, Math.min(100, 66 + a.percent * 1.1))}%` }} />
            </span>
          </li>
        ))}
      </ul>
      {behind.length > 0 && (
        <p className="mt-6 text-[17px] font-semibold">
          {`Your ${behind.length > 1 ? `${behind.slice(0, -1).join(', ')} and ${behind.at(-1)}` : behind[0]} will get extra work.`}
        </p>
      )}
    </div>
  )
}
