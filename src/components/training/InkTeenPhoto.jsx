// The 13–17 photo moment at the end of first-run setup. No body photos and no
// AI: one optional photo of their first workout (shoes, gym, crew) that stays
// on the phone. lib/workout-photo.js keeps it; Progress shows it later.
import { useEffect, useRef, useState } from 'react'
import { isNativeApp } from '../../lib/native.js'
import { pickDevicePhoto, preparePhoto } from '../../lib/photos.js'
import { deleteWorkoutPhoto, loadWorkoutPhoto, saveWorkoutPhoto } from '../../lib/workout-photo.js'
import { uid } from '../../lib/id.js'
import { shortLabel } from '../../lib/date.js'
import { Kicker, Svg, Title } from './ink-kit.jsx'
import './ink-teen-photo.css'

const CAMERA = [
  'M4 8.5a2 2 0 0 1 2-2h2.2l1.4-2h4.8l1.4 2H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
  'M12 16a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
]

/** The saved photo, read back from the phone. */
export function useWorkoutPhoto(id) {
  const [image, setImage] = useState(undefined)
  useEffect(() => {
    let live = true
    setImage(undefined)
    loadWorkoutPhoto(id)
      .then((found) => live && setImage(found))
      .catch(() => live && setImage(null))
    return () => {
      live = false
    }
  }, [id])
  return image
}

export function TeenPhoto({ headingRef, profile, today, choose }) {
  const camera = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const old = profile.firstWorkoutPhoto?.id
  const keep = async (photo) => {
    if (!photo) return
    const id = uid()
    await saveWorkoutPhoto(id, photo.preview)
    // A retake replaces the one before it.
    if (old) void deleteWorkoutPhoto(old).catch(() => {})
    choose({ baselineMode: 'none', firstWorkoutPhoto: { id, date: today } })
  }
  const run = async (work) => {
    setBusy(true)
    setError('')
    try {
      await work()
    } catch (e) {
      setError(e?.message || 'This photo could not be saved.')
    } finally {
      setBusy(false)
    }
  }
  const take = () => {
    if (busy) return
    if (!isNativeApp()) camera.current?.click()
    else run(async () => keep(await pickDevicePhoto(true)))
  }
  const loadFile = (e) => {
    const item = e.target.files?.[0]
    e.target.value = ''
    if (item) run(async () => keep(await preparePhoto(item)))
  }
  const skip = () => {
    if (busy) return
    // Saying no after a photo was taken lets that photo go too.
    if (old) void deleteWorkoutPhoto(old).catch(() => {})
    choose({ baselineMode: 'none', firstWorkoutPhoto: null })
  }
  return (
    <div className="tp-screen">
      <div className="tp-frame" aria-hidden="true">
        <span>
          <Svg d={CAMERA} size={30} width={1.8} />
        </span>
      </div>
      <Kicker accent>Workout one</Kicker>
      <Title headingRef={headingRef} style={{ fontSize: 40 }}>
        Snap your first workout?
      </Title>
      <p className="tp-sub">Your shoes, your gym, your crew. It stays on your phone.</p>
      {error && (
        <p className="tp-error" role="alert">
          {error}
        </p>
      )}
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={loadFile}
        hidden
      />
      <div className="ink-foot tp-foot">
        <button type="button" className="ink-cta" disabled={busy} onClick={take}>
          {busy ? 'Saving…' : 'Take a photo'}
        </button>
        <button type="button" className="ink-link" disabled={busy} onClick={skip}>
          Not now
        </button>
      </div>
    </div>
  )
}

export function TeenSaved({ headingRef, profile }) {
  const image = useWorkoutPhoto(profile.firstWorkoutPhoto?.id)
  return (
    <div className="tp-screen">
      <Title headingRef={headingRef} style={{ marginTop: 18, fontSize: 40 }}>
        First one saved.
      </Title>
      <WorkoutPhotoCard image={image} label="Today" className="tp-saved ink-rise" />
    </div>
  )
}

/** The photo with its tag. */
export function WorkoutPhotoCard({ image, label, className = '' }) {
  return (
    <figure className={`tp-card ${className}`}>
      {image ? <img src={image} alt="Your first workout" /> : <span className="tp-card-empty" />}
      <figcaption>
        <b>Workout one</b>
        <span aria-hidden="true"> · </span>
        {label}
      </figcaption>
    </figure>
  )
}

/** Progress → Workouts: the first-workout photo, when there is one on this phone. */
export function FirstWorkoutPhoto({ photo, today }) {
  const image = useWorkoutPhoto(photo?.id)
  if (!photo?.id || !image) return null
  return (
    <WorkoutPhotoCard
      image={image}
      label={photo.date === today ? 'Today' : shortLabel(photo.date)}
      className="dash-box tp-progress"
    />
  )
}
