/**
 * A strength target as steps: the weights already reached (from real top
 * sets, each the first time it was lifted), then the next step and the
 * target. No dates are promised for the steps ahead.
 * `points` are a lift's top sets by date, oldest first: [{ date, value }].
 */
export function goalLadder(points, target, unit) {
  const reached = []
  for (const p of points) if (!reached.length || p.value > reached.at(-1).value) reached.push(p)
  const done = reached.length > 4 ? [reached[0], ...reached.slice(-3)] : reached
  const step = unit === 'kg' ? 2.5 : 5
  if (!reached.length) return { done: [], ahead: target > 0 ? [target] : [] }
  const best = reached.at(-1).value
  const ahead = []
  if (target > best) {
    const next = Math.min(target, Math.floor(best / step) * step + step)
    ahead.push(next)
    const middle = Math.round((next + target) / 2 / step) * step
    if (target - next > step * 2 && middle > next && middle < target) ahead.push(middle)
    if (next < target) ahead.push(target)
  }
  return { done, ahead }
}
