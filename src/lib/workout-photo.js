// The photo a 13–17 year old can take at the end of setup: their shoes, their
// gym, their crew. No AI ever sees it and it is never sent anywhere. The image
// lives in the same on-device store as check-in previews (photo-store.js),
// under its own id, as `{ moment }`; the training settings only keep
// `firstWorkoutPhoto: { id, date }`. Backups carry the image inline and a
// restore puts it back in the store (backup.js).
import { deletePreviews, loadPreviews, savePreviews } from './photo-store.js'

export const MAX_MOMENT = 1_000_000

/** A small on-device JPEG, the only shape the store keeps for this photo. */
export const validMoment = (image) =>
  typeof image === 'string' && image.startsWith('data:image/jpeg;base64,') && image.length <= MAX_MOMENT

export async function saveWorkoutPhoto(id, image) {
  if (!validMoment(image)) throw new Error('This photo could not be saved.')
  await savePreviews(id, { moment: image })
}

export async function loadWorkoutPhoto(id) {
  if (!id) return null
  const found = await loadPreviews([id])
  return validMoment(found[id]?.moment) ? found[id].moment : null
}

export const deleteWorkoutPhoto = (id) => (id ? deletePreviews([id]) : Promise.resolve())
