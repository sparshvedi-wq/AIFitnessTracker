import { lazy, useState } from 'react'

// A screen kept out of the first download and fetched in the background as
// soon as the app has drawn (see preloadScreens). Once fetched it draws
// straight away, like a screen that was always there; only a tap that beats
// the download waits behind the nearest loading state.
export default function preloadable(load) {
  let Loaded = null
  let pending = null
  const preload = () =>
    (pending ||= load().then(
      (module) => (Loaded = module.default),
      (error) => {
        // A failed download can be tried again on the next visit.
        pending = null
        throw error
      },
    ))
  const Lazy = lazy(() => preload().then((component) => ({ default: component })))
  function Screen(props) {
    const [Component] = useState(() => Loaded || Lazy)
    return <Component {...props} />
  }
  Screen.preload = preload
  return Screen
}

/** Fetches the given screens one after another once the browser is idle. */
export function preloadScreens(screens) {
  const run = async () => {
    for (const screen of screens) await screen.preload().catch(() => {})
  }
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(() => void run(), { timeout: 1500 })
    return () => window.cancelIdleCallback(id)
  }
  const id = setTimeout(() => void run(), 200)
  return () => clearTimeout(id)
}
