import Icon from '../Icon.jsx'
import { ONBOARDING_ART } from '../../lib/onboarding-art.js'
import './first-workout.css'

// One screen before the first set ever: what this session is for, once.
export default function FirstSessionIntro({ weighted, onStart, onMinimize }) {
  return (
    <section className="first-intro" aria-labelledby="first-intro-title">
      <header className="flex items-center">
        <button onClick={onMinimize} className="icon-btn" aria-label="Minimize workout">
          <Icon name="chevronDown" size={20} strokeWidth={2.2} />
        </button>
      </header>
      <div className="first-intro-stage" aria-hidden="true">
        <span className="floor-glow first-intro-floor" />
        <img src={weighted ? ONBOARDING_ART.strength : ONBOARDING_ART.movement} alt="" />
      </div>
      <h2 id="first-intro-title" className="first-intro-title">
        {weighted ? 'Start light.' : 'Start easy.'}
      </h2>
      <p className="first-intro-copy">You’ll build from here.</p>
      <button className="btn-primary first-intro-start min-h-12 w-full" onClick={onStart}>
        Let’s go
      </button>
    </section>
  )
}
