// Development only (demo.html): play the date questions, the ending and the
// paywall as anyone. Uses the real screens; nothing is read from or saved to
// the app's data.
import { useEffect, useMemo, useState } from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/fraunces/full.css'
import '@fontsource-variable/hanken-grotesk'
import './index.css'
import './demo.css'
import InkOnboarding from './components/training/InkOnboarding.jsx'
import { LONG_OPTIONS, NONE_INDEX, TARGET_OPTIONS, avoidOptions, endingSteps, eventOptions, isTeen, reasonOptions, toggleAvoid, wearOptions, whoOptions } from './lib/ending.js'
import { todayKey } from './lib/date.js'

const AGES = [['15', '13–17'], ['24', '18–29'], ['37', '30–44'], ['52', '45–59'], ['66', '60+']]
const GENDERS = [['Woman', 'Woman'], ['Man', 'Man'], ['Non-binary', 'Non-binary'], ['Prefer not to say', 'Not said']]
const GOALS = [['Build muscle', 'Build muscle'], ['Get stronger', 'Get stronger'], ['Lose weight', 'Lose weight'], ['General fitness', 'Feel fitter']]
const NAMES = {
  target: 'Milestone', 'target-event': 'Event', 'target-moment': 'Picture the day',
  'end-why': 'Motivation', 'end-who': 'Who it’s for', 'end-hide': 'Training obstacles', 'end-long': 'Goal history',
  'end-heard': 'Their starting point', 'end-wear': 'Wardrobe choices', 'end-wear-dream': 'Picture getting ready',
  'end-day': 'Picture the day', 'end-them': 'Who matters', 'end-feel': 'What they’re working toward',
  'end-regret': 'First session', 'paywall-plans': 'Preview offer',
}
const any = (list) => list[Math.floor(Math.random() * list.length)]

/** Answers that don't exist for this person are swapped for ones that do. */
function tidy(p) {
  const teen = Number(p.age) < 18
  const next = { ...p, ageGroup: teen ? '13-17' : '18+', onboardingAgeConfirmed: true, exactAge: teen ? undefined : Number(p.age) }
  if (teen && next.goal === 'Lose weight') next.goal = 'General fitness'
  const events = eventOptions(next)
  if (!events.some(([id]) => id === next.targetEvent)) next.targetEvent = events[0][0]
  const who = whoOptions(next)
  if (!who.some(([id]) => id === next.story.who)) next.story = { ...next.story, who: who[0][0] }
  return next
}
const START = tidy({ age: '24', gender: 'Man', goal: 'Build muscle', targetBy: 'summer', story: { why: 0, who: 'me', wear: ['training'], hide: [1], long: 'year' } })
const stepsOf = (p) => ['target', ...(p.targetBy === 'event' ? ['target-event'] : []), 'target-moment', ...endingSteps(p), 'paywall-plans']

function Chips({ label, options, value, onPick }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div>
        {options.map(([id, text]) => (
          <button key={id} type="button" aria-pressed={[].concat(value).includes(id)} onClick={() => onPick(id)}>
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function Demo() {
  const [p, setP] = useState(START)
  const [step, setStep] = useState('target')
  const [open, setOpen] = useState(true)
  const [turn, setTurn] = useState(0)
  const today = useMemo(todayKey, [])
  const steps = stepsOf(p)
  const at = steps.includes(step) ? step : steps[0]
  const teen = isTeen(p)
  const change = (patch) => setP((was) => tidy({ ...was, ...patch }))
  const tell = (patch) => change({ story: { ...p.story, ...patch } })
  const flipWear = (id) => {
    const wear = p.story.wear || []
    tell({ wear: wear.includes(id) ? wear.filter((x) => x !== id) : [...wear, id] })
  }
  const go = (to, from = p) => {
    const list = stepsOf(from)
    setStep(list.includes(to) ? to : list[0])
    setTurn((n) => n + 1)
  }
  const onward = (from = p) => {
    const list = stepsOf(from)
    go(list[list.indexOf(at) + 1] || list[0], from)
  }
  const random = () => {
    const next = tidy({ age: any(AGES)[0], gender: any(GENDERS)[0], goal: any(GOALS)[0], targetBy: any(TARGET_OPTIONS)[0], story: { why: 0, hide: [0], long: any(LONG_OPTIONS)[0] } })
    next.targetEvent = any(eventOptions(next))[0]
    next.story = { ...next.story, why: any([0, 1, 2, 3]), who: any(whoOptions(next))[0], hide: any([[0], [1], [2], [0, 1], [1, 2], [0, 2], [0, 1, 2], [NONE_INDEX]]) }
    setP(next)
    go(at, next)
  }
  // On a phone the answers cover the screen, so play with them closed.
  useEffect(() => {
    if (!open) document.querySelector('.demo-phone h1')?.focus({ preventScroll: true })
  }, [open])
  return (
    <main className="demo" data-open={open}>
      <section className="demo-panel" aria-label="Answers">
        <header>
          <h1>Play it as anyone</h1>
          <button type="button" onClick={random}>
            Surprise me
          </button>
        </header>
        <Chips label="Age" options={AGES} value={p.age} onPick={(age) => change({ age })} />
        <Chips label="Gender" options={GENDERS} value={p.gender} onPick={(gender) => change({ gender })} />
        <Chips label="Goal" options={GOALS.filter(([id]) => !teen || id !== 'Lose weight')} value={p.goal} onPick={(goal) => change({ goal })} />
        <Chips label="When" options={TARGET_OPTIONS} value={p.targetBy} onPick={(targetBy) => change({ targetBy })} />
        {p.targetBy === 'event' && <Chips label="Which event" options={eventOptions(p)} value={p.targetEvent} onPick={(targetEvent) => change({ targetEvent })} />}
        <Chips label="Why" options={reasonOptions(p).map(([text], i) => [i, text])} value={p.story.why} onPick={(why) => tell({ why })} />
        <Chips label="Who it’s for" options={whoOptions(p)} value={p.story.who} onPick={(who) => tell({ who })} />
        <Chips label="What they’d love to wear" options={wearOptions(p)} value={p.story.wear} onPick={flipWear} />
        {!teen && (
          <>
            <Chips label="Training obstacles" options={avoidOptions(p).map((m, i) => [i, m.answer])} value={p.story.hide} onPick={(i) => tell({ hide: toggleAvoid(p.story.hide, i).length ? toggleAvoid(p.story.hide, i) : [i] })} />
            <Chips label="How long the goal has mattered" options={LONG_OPTIONS} value={p.story.long} onPick={(long) => tell({ long })} />
          </>
        )}
        <Chips label="Jump to" options={steps.map((id) => [id, NAMES[id]])} value={at} onPick={(id) => { go(id); setOpen(false) }} />
        <div className="demo-play">
          <button type="button" onClick={() => { go('target'); setOpen(false) }}>
            Play from the start
          </button>
        </div>
      </section>
      <button type="button" className="demo-change" onClick={() => setOpen(true)}>
        Change answers
      </button>
      <section className="demo-phone" aria-label="The app">
        <InkOnboarding
          key={`${turn}`}
          step={at}
          steps={steps}
          profile={p}
          name=""
          today={today}
          set={change}
          choose={(patch) => { const next = tidy({ ...p, ...patch }); setP(next); onward(next) }}
          onPrimary={() => onward()}
          onNext={() => go('target')}
          onSubscribe={() => go('target')}
          onBack={steps.indexOf(at) ? () => go(steps[steps.indexOf(at) - 1]) : null}
        />
      </section>
    </main>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(<Demo />)
