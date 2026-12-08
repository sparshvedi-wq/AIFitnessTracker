import visuals from './exercise-visuals.json' with { type: 'json' }

// Only exercises with a real M1 demonstration get a picture; others show their name.
// The web app loads WebP copies made by scripts/build-exercise-images.mjs: a
// small one for thumbnails and the full one for "How to do it". The packaged
// phone app carries its own single copy of each.
function guideImage(exId, small) {
  if (!exId || !Object.hasOwn(visuals, exId)) return null
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/'
  if (import.meta.env?.MODE === 'native') return `${base}exercise-guides/${exId}.webp`
  return `${base}exercise-guides/web/${exId}${small ? '.small' : ''}.webp`
}

/** A thumbnail, at most 150 px a frame on screen. */
export const exerciseThumb = (exId) => guideImage(exId, true)
/** The full demonstration, for pictures as wide as the screen. */
export const exerciseGuideImage = (exId) => guideImage(exId, false)

// Up to `limit` exercises from a plan that have a demonstration, in plan order.
export function planThumbs(items = [], limit = 3) {
  const seen = new Set()
  const out = []
  for (const it of items) {
    if (seen.has(it.exId)) continue
    seen.add(it.exId)
    const src = exerciseThumb(it.exId)
    if (src) out.push({ exId: it.exId, src })
    if (out.length >= limit) break
  }
  return out
}
