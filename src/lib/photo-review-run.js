// One photo review: a quality check of each view, then the review itself.
// Shared by the Photos screen and the onboarding steps. Adults only: callers
// check canUseAI first, and the server checks the age band again.
import { PHOTO_ANGLES, PHOTO_REVIEW_UNAVAILABLE, photoRequest, photoReviewAvailable } from './photos.js'

/** A view that needs retaking. `angle` says which one. */
export class RetakeError extends Error {
  constructor(angle, message) {
    super(message)
    this.angle = angle
  }
}

/**
 * @param photos   { front, side, back } each { base64 }
 * @param cache    Map of quality checks already done for these exact images
 * @param onStep   (label) while it works
 * @param onCheck  (angle, quality) after each view is checked
 */
export async function runPhotoReview({
  photos,
  goal,
  synthetic = false,
  simulate = false,
  signal,
  cache = new Map(),
  onStep = () => {},
  onCheck = () => {},
}) {
  if (new Set(PHOTO_ANGLES.map((a) => photos[a]?.base64)).size !== 3)
    throw new Error('Use three different photos: front, side and back.')
  if (import.meta.env?.DEV && simulate) {
    onStep('Reviewing your photos…')
    const { demoReview } = await import('./photo-demo.js')
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 4200)
      signal?.addEventListener(
        'abort',
        () => {
          clearTimeout(timer)
          resolve()
        },
        { once: true },
      )
    })
    return demoReview()
  }
  const available = await photoReviewAvailable(signal)
  if (signal?.aborted) return null
  if (!available) throw new Error(PHOTO_REVIEW_UNAVAILABLE)
  const common = {
    consent: true,
    ownPhotosConfirmed: !synthetic,
    ageGroup: '18+',
    ...(synthetic ? { synthetic: true } : {}),
  }
  for (const a of PHOTO_ANGLES) {
    onStep(`Checking ${a} view…`)
    const key = `${synthetic}:${common.ageGroup}:${a}:${photos[a].base64}`
    let quality = cache.get(key)
    if (!quality) {
      quality = await photoRequest('/api/photo-quality', { ...common, photo: { angle: a, base64: photos[a].base64 } }, signal)
      if (signal?.aborted) return null
      cache.set(key, quality)
    }
    onCheck(a, quality)
    if (!quality.usable) throw new RetakeError(a, `${a}: ${quality.feedback}`)
  }
  onStep('Reviewing your photos…')
  const review = await photoRequest(
    '/api/photo-assessments',
    { ...common, goal, photos: PHOTO_ANGLES.map((a) => ({ angle: a, base64: photos[a].base64 })) },
    signal,
  )
  if (signal?.aborted) return null
  if (review.status !== 'ready') {
    const bad = PHOTO_ANGLES.find((a) => !review.views?.[a]?.usable)
    throw new RetakeError(bad || 'front', bad ? `${bad}: ${review.views[bad].feedback}` : 'Replace the flagged photos.')
  }
  return review
}
