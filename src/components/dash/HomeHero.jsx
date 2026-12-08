// Home's main panel: what to do right now, very big, with one button.
import Icon from '../Icon.jsx'
import { ONBOARDING_ART } from '../../lib/onboarding-art.js'

const FIGURE = { 'Build muscle': 'muscle', 'Get stronger': 'strength', 'Lose weight': 'weight' }
export const figureFor = (goal) => ONBOARDING_ART[FIGURE[goal] || 'look-everyday']

// Long words get smaller letters, so a name never breaks in the middle or
// runs into the figure: the longest word fits about 150px (a letter is about
// half its size wide), between 30 and 54px.
export const heroTitleSize = (text) => {
  const longest = Math.max(...text.split(/\s+/).map((w) => w.length))
  return Math.max(30, Math.min(54, Math.floor(150 / (0.52 * longest))))
}

export default function HomeHero({
  title,
  detail,
  note,
  art,
  progress,
  button,
  onButton,
  disabled,
  onTune,
  tuneLabel = 'Change today',
}) {
  return (
    <section className="hero" aria-label="Today">
      <img className="hero-figure" src={art} alt="" decoding="async" />
      <h2 className="big hero-title" style={{ fontSize: heroTitleSize(title) }}>
        {title}
      </h2>
      {detail && <p className="hero-detail">{detail}</p>}
      {note && <p className="hero-note">{note}</p>}
      {progress != null && (
        <span className="hero-progress" aria-hidden="true">
          <i style={{ width: `${Math.max(4, progress * 100)}%` }} />
        </span>
      )}
      <div className="hero-foot">
        <button type="button" className="hero-go btn-primary" disabled={disabled} onClick={onButton}>
          {button}
        </button>
        {onTune && (
          <button type="button" className="hero-tune" aria-label={tuneLabel} onClick={onTune}>
            <Icon name="sliders" size={23} strokeWidth={2.1} />
          </button>
        )}
      </div>
    </section>
  )
}
