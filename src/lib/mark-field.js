// Where every tally mark sits in each scene of the film before the paywall.
// The same marks are in every scene; only their targets change, so one mark
// becomes a week, the week a year, and the year someone's name.
//
// A mark is a stroke from its base (x, y): `a` is its lean from upright in
// radians, `l` its length, `w` its width, `o` its opacity, `c` how blue it is
// (0–1) and `d` how long it waits before moving, in seconds.

export const SCENES = ['one', 'week', 'weeks', 'year', 'name', 'seven']
const SLASH = (60 * Math.PI) / 180
/** Enough marks to draw a name crisply, even at one workout a week. */
const MIN_MARKS = 280

export const marksFor = (pace) => Math.max(MIN_MARKS, pace * 52)
const hidden = (at, d = 0) => ({ ...at, o: 0, d })
const mid = (box) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 })

/** Seven columns, the first and last flush with the words below. */
function columns(box, w) {
  const step = Math.min(64, (box.w - w) / 6)
  return { step, left: mid(box).x - step * 3 }
}
/** The week's slots, workouts first, so a mark keeps its day between scenes. */
const daysFirst = (days) => [0, 1, 2, 3, 4, 5, 6].sort((a, b) => Number(days[b]) - Number(days[a]) || a - b)

/** A single stroke, as tall as the stage comfortably holds. */
export function one({ count, box }) {
  const l = Math.min(230, box.h * 0.6)
  const { x, y } = mid(box)
  const mark = { x, y: y + l / 2, a: 0.02, l, w: Math.max(8, l * 0.05), o: 1, c: 0, d: 0 }
  return Array.from({ length: count }, (_, i) => (i ? hidden(mark) : mark))
}

/** Seven days: a tall stroke for each workout, a short faint one for rest. */
export function week({ count, pace, days, box }) {
  const { step, left } = columns(box, 8)
  const tall = Math.min(190, box.h * 0.48)
  const base = mid(box).y + tall / 2
  const spots = daysFirst(days).map((slot, k) => ({
    x: left + slot * step,
    y: base,
    a: 0,
    l: k < pace ? tall : 14,
    w: k < pace ? 8 : 5,
    o: k < pace ? 1 : 0.26,
    c: 0,
    d: slot * 0.055,
  }))
  return Array.from({ length: count }, (_, i) => (i < 7 ? spots[i] : hidden(spots[i % Math.max(1, pace)])))
}

/** Five weeks, one to a row. `fading`: they thin out until nothing is left. */
export function weeks({ count, pace, days, box, fading = false }) {
  const rows = 5
  const gap = Math.min(78, box.h / rows)
  const l = gap * 0.6
  const { step, left } = columns(box, 8)
  const slots = daysFirst(days)
  const top = mid(box).y - (gap * rows) / 2
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / pace)
    const k = i % pace
    const inside = row < rows
    const at = {
      x: left + slots[k] * step,
      y: top + Math.min(row, rows - 1) * gap + gap / 2 + l / 2,
      a: 0,
      l,
      w: 7,
      c: 0,
      d: Math.min(row, rows - 1) * 0.13 + slots[k] * 0.02,
    }
    if (!inside) return hidden(at)
    if (!fading) return { ...at, o: 1 }
    // Week by week fewer marks, each fainter and shorter than the last.
    const alive = [pace, Math.max(1, pace - 1), Math.max(1, Math.ceil(pace / 2)), Math.ceil(pace / 4), 0][row]
    const kept = k < alive
    return { ...at, o: kept ? [1, 0.82, 0.5, 0.26, 0][row] : 0.07, l: kept ? l * [1, 0.96, 0.84, 0.7, 0.5][row] : l * 0.5 }
  })
}

/** A year in groups of five, the fifth struck across in blue. */
export function year({ count, total, box }) {
  const groups = Math.ceil(total / 5)
  let across = 4
  let best = Infinity
  // The grid whose cells are closest to a tally group's own shape.
  for (let n = 4; n <= 14; n++) {
    const off = Math.abs(Math.log(box.w / n / (box.h / Math.ceil(groups / n)) / 1.12))
    if (off < best) [best, across] = [off, n]
  }
  const rows = Math.ceil(groups / across)
  const cellW = box.w / across
  const gap = cellW * 0.16
  const long = gap * 4.4
  // Spread so the first and last groups touch the same edges as the words.
  const span = long * Math.sin(SLASH)
  const pitch = (box.w - span) / (across - 1)
  const cellH = Math.min(box.h / rows, cellW * 1.15)
  const top = mid(box).y - (cellH * rows) / 2
  const l = cellH * 0.56
  const w = Math.max(1.5, Math.min(3, cellW * 0.06))
  return Array.from({ length: count }, (_, i) => {
    const n = Math.min(i, total - 1)
    const group = Math.floor(n / 5)
    const k = n % 5
    const cx = box.x + span / 2 + (group % across) * pitch
    const base = top + (Math.floor(group / across) + 0.5) * cellH + l / 2
    const at =
      k === 4
        ? { x: cx - (long * Math.sin(SLASH)) / 2, y: base - l / 2 + (long * Math.cos(SLASH)) / 2, a: SLASH, l: long, c: 1 }
        : { x: cx + (k - 1.5) * gap, y: base, a: 0, l, c: 0 }
    const mark = { ...at, w, o: 1, d: (n / total) * 1.05 }
    return i < total ? mark : hidden(mark)
  })
}

/**
 * Cuts filled shapes into upright strokes `dx` apart, like an engraving.
 * @param filled (x, y) => is this pixel inside a letter?
 */
export function hatch(filled, width, height, dx) {
  const strokes = []
  for (let x = dx / 2; x < width; x += dx) {
    let from = null
    for (let y = 0; y <= height; y++) {
      const ink = y < height && filled(Math.floor(x), y)
      if (ink && from === null) from = y
      if (!ink && from !== null) {
        if (y - from >= 2) strokes.push({ x, top: from, bottom: y })
        from = null
      }
    }
  }
  return strokes
}

/** The finest hatching of a name that uses no more than `count` marks. */
export function hatchToFit(filled, width, height, count) {
  let low = 2.2
  let high = Math.max(4, width / 4)
  let best = hatch(filled, width, height, high)
  let dx = high
  for (let i = 0; i < 14; i++) {
    const at = (low + high) / 2
    const strokes = hatch(filled, width, height, at)
    if (strokes.length <= count) {
      best = strokes
      dx = at
      high = at
    } else low = at
  }
  return { strokes: best, dx }
}

/** The marks stand up as letters. `art` is hatchToFit() placed on the stage. */
export function name({ count, box, art }) {
  const { x: cx, y: cy } = mid(box)
  const left = cx - art.width / 2
  const top = cy - art.height / 2
  const w = Math.min(5, art.dx * 0.6)
  return Array.from({ length: count }, (_, i) => {
    const s = art.strokes[Math.min(i, art.strokes.length - 1)]
    const inset = Math.min(w / 2, (s.bottom - s.top) / 3)
    const mark = {
      x: left + s.x,
      y: top + s.bottom - inset,
      a: 0,
      l: Math.max(0.5, s.bottom - s.top - inset * 2),
      w,
      o: 1,
      c: 0,
      d: (s.x / art.width) * 0.5,
    }
    return i < art.strokes.length ? mark : hidden(mark)
  })
}

/** The free week: seven strokes, the three days that matter in blue. */
export function seven({ count, box }) {
  const { step, left } = columns(box, 8)
  const l = Math.min(130, box.h * 0.62)
  const base = mid(box).y + l / 2
  return Array.from({ length: count }, (_, i) => {
    const k = Math.min(6, Math.floor((i / count) * 7))
    const mark = { x: left + k * step, y: base, a: 0, l, w: 8, o: 1, c: [0, 4, 6].includes(k) ? 1 : 0, d: k * 0.06 }
    return i === Math.ceil((k * count) / 7) ? mark : hidden(mark)
  })
}

/** The four struck groups of the screen before, so the film starts from them. */
export function fromGroups(groups, count) {
  const marks = groups.flatMap(({ x, y, size }) => {
    const w = size * 0.11
    const long = size * 1.375
    return [
      ...[0, 1, 2, 3].map((k) => ({ x: x + w / 2 + (k * (size - w)) / 3, y: y + size - w / 2, a: 0, l: size - w, w, o: 1, c: 0 })),
      { x: x + size / 2 - (long * Math.sin(SLASH)) / 2, y: y + size / 2 + (long * Math.cos(SLASH)) / 2, a: SLASH, l: long, w, o: 1, c: 1 },
    ]
  })
  return Array.from({ length: count }, (_, i) => ({ ...marks[i % marks.length], ...(i < marks.length ? {} : { o: 0 }), d: 0 }))
}

/** Gives each mark the nearest-in-order target, so flights rarely cross. */
export function matchByX(current, targets) {
  const order = (list) => list.map((m, i) => [m.x, i]).sort((a, b) => a[0] - b[0])
  const from = order(current)
  const to = order(targets)
  const out = new Array(targets.length)
  from.forEach(([, i], k) => {
    out[i] = targets[to[k][1]]
  })
  return out
}
