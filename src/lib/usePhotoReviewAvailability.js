import { useEffect, useState } from 'react'
import { photoReviewAvailable } from './photos.js'

export default function usePhotoReviewAvailability(eligible, simulate = false) {
  const [available, setAvailable] = useState(null)
  useEffect(() => {
    if (!eligible || simulate) return
    const controller = new AbortController()
    void photoReviewAvailable(controller.signal).then((result) => {
      if (!controller.signal.aborted) setAvailable(result)
    })
    return () => controller.abort()
  }, [eligible, simulate])
  return eligible && (simulate || available)
}
