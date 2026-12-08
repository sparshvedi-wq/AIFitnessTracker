// The first thing someone sees, usually straight from an ad: the product
// itself. A set in the player with its weight already picked, the promise in
// one line, and one button.
import './onboarding-intro.css'
import { exerciseGuideImage } from '../../lib/exercise-thumbs.js'
import { ONBOARDING_ART } from '../../lib/onboarding-art.js'

export const INTRO_SLIDES = 1
export const INTRO_CTA = ['Build my workout']

const HOOK_CHIPS = ['Every weight picked', 'Fits your time', 'Gym or home']

export default function OnboardingIntro({ headingRef, state }) {
  const kg = state.settings.weightUnit === 'kg'
  const image = exerciseGuideImage('goblet-squat') || ONBOARDING_ART.strength
  return (
    <div className="story hook">
      <div className="hook-player" role="img" aria-label={`Goblet squat, set 2 of 3: ${kg ? '18 kg' : '40 lb'} for 10 reps`}>
        <div className="hook-stage">
          <img src={image} alt="" />
          <span className="hook-set" aria-hidden="true">Set 2 of 3</span>
          <span className="hook-dots" aria-hidden="true">
            <i className="is-done" />
            <i className="is-done" />
            <i />
          </span>
        </div>
        <div className="hook-row" aria-hidden="true">
          <span>Goblet squat</span>
          <b>{kg ? '18 kg' : '40 lb'} × 10</b>
        </div>
      </div>
      <h3 ref={headingRef} tabIndex={-1} className="story-title hook-title">
        Know exactly what to lift.
      </h3>
      <ul className="hook-chips" aria-label="What Tally does">
        {HOOK_CHIPS.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </div>
  )
}
