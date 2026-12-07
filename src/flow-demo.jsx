// Development only (flow-demo.html): play the whole first run, or just the
// ending, as anyone. These are the real screens with a throwaway profile;
// nothing is read from or saved to anyone's Tally data. Two stand-ins: the
// camera (a "Continue" button) and the AI look-over, which needs real photos.
import { useEffect, useMemo, useState } from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/fraunces/full.css'
import '@fontsource-variable/hanken-grotesk'
import './index.css'
import './look.css'
import './demo.css'
import './flow-demo.css'
import { AppContext } from './store/context.js'
import InkOnboarding from './components/training/InkOnboarding.jsx'
import { Svg } from './components/training/ink-kit.jsx'
import {
  LONG_OPTIONS,
  NONE_INDEX,
  TARGET_OPTIONS,
  avoidOptions,
  bandOf,
  endingSteps,
  eventOptions,
  isTeen,
  reasonOptions,
  toggleAvoid,
  wearOptions,
  whoOptions,
} from './lib/ending.js'
import { CAPSULE_REVIEW_STEPS, REASON_OPTIONS, REASON_BARRIERS, onboardingSteps } from './lib/onboarding.js'
import { VARIETY_OPTIONS } from './lib/onboarding-questions.js'
import { capsuleOpensOn } from './lib/capsule.js'
import { todayKey } from './lib/date.js'
import { defaultState } from './lib/storage.js'

const AGES = [['15', '13–17'], ['24', '18–29'], ['37', '30–44'], ['52', '45–59'], ['66', '60+']]
const GENDERS = [['Woman', 'Woman'], ['Man', 'Man'], ['Non-binary', 'Non-binary'], ['Prefer not to say', 'Not said']]
const GOALS = [['Build muscle', 'Build muscle'], ['Get stronger', 'Get stronger'], ['Lose weight', 'Lose weight'], ['General fitness', 'Feel fitter']]
const LIFTED = [['Starting out', 'New to it'], ['Some experience', 'A little'], ['Experienced', 'A lot']]
const SPORT = [['none', 'No sport'], ['soccer', 'Soccer, sport first'], ['tennis', 'Tennis, both equally']]
const CAPSULE = [['none', 'Not now'], ['sealed', 'Sealed'], ['ai', 'Sealed + AI look-over']]
const FIRST = [['now', 'Right now'], ['later', 'Later today'], ['unsure', 'Not sure']]
const NAMES = {
  welcome: 'Hook', tried: 'What they’ve tried', stakes: 'The cost', adapts: 'The fix', reason: 'Why they came',
  'reason-moment': 'Reason moment', about: 'Name', age: 'Age', 'exact-age': 'Exact age', gender: 'Gender', hello: 'Hello',
  goal: 'Goal', 'goal-moment': 'Goal moment', physique: 'Look', target: 'Date in mind', 'target-event': 'Event',
  'target-moment': 'First imagine', experience: 'Lifted before', rhythm: 'How often', 'rhythm-moment': 'Week moment',
  time: 'How long', 'time-moment': 'Time split', location: 'Where', home: 'Home too', equipment: 'Equipment',
  'home-loads': 'Dumbbells', 'home-kettlebells': 'Kettlebells', 'home-barbell': 'Barbell', movement: 'Space',
  'place-moment': 'Place moment', when: 'Time of day', 'busy-moment': 'Missed day', comfort: 'Sore spots',
  'comfort-moment': 'Sore-spot moment', sports: 'Sport', 'sport-choice': 'Which sports', priority: 'What comes first',
  'sport-moment': 'Sport moment', variety: 'Variety', 'variety-moment': 'Variety moment', 'building-demo': 'Writing the plan',
  'plan-ready': 'Week one', handled: 'Off your mind', projection: 'Where it goes', pledge: 'First workout', sign: 'Sign',
  signed: 'Signed', capsule: 'Time capsule', photos: 'Photos', 'capsule-sealed': 'Sealed', 'capsule-ai': 'AI question',
  'capsule-scan': 'Areas checked', 'end-why': 'Why it matters', 'end-who': 'Who it’s for', 'end-hide': 'What’s in the way',
  'end-long': 'How long it’s mattered', 'end-heard': 'Heard', 'end-wear': 'What they’d wear', 'end-wear-fear': 'That feeling',
  'end-wear-dream': 'Imagine: wearing it', 'end-capsule': 'Imagine: the capsule', 'end-day': 'Imagine: the day',
  'end-them': 'Imagine: who it’s for', 'end-feel': 'Hold on to that', 'end-regret': 'First session',
  'paywall-plans': 'Paywall', 'starting-weights': 'Starting weights', 'photo-allow': 'AI consent', manual: 'Height and weight',
  'photo-teen': 'Workout photo', 'ready-demo': 'Day one',
}
const any = (list) => list[Math.floor(Math.random() * list.length)]

/** Answers that don't exist for this person are swapped for ones that do. */
function tidy(p) {
  const teen = Number(p.age) < 18
  const next = {
    ...p,
    ageGroup: teen ? '13-17' : '18+',
    onboardingAgeConfirmed: true,
    exactAge: teen ? undefined : Number(p.age),
    ageBand: teen ? undefined : bandOf(Number(p.age)),
  }
  if (teen) {
    if (next.goal === 'Lose weight') next.goal = 'General fitness'
    next.photoCapsule = null
  }
  const events = eventOptions(next)
  if (!events.some(([id]) => id === next.targetEvent)) next.targetEvent = events[0][0]
  const who = whoOptions(next)
  if (!who.some(([id]) => id === next.story.who)) next.story = { ...next.story, who: who[0][0] }
  const wear = wearOptions(next).map(([id]) => id)
  if (!(next.story.wear || []).some((id) => wear.includes(id))) next.story = { ...next.story, wear: [wear[0]] }
  return next
}

const capsuleFor = (kind, today) =>
  kind === 'none'
    ? null
    : { want: true, checkinId: 'demo', photos: ['front', 'side', 'back'], sealedOn: today, opensOn: capsuleOpensOn(today), ai: kind === 'ai' ? 'yes' : 'no' }
const capsuleKind = (c) => (!c?.checkinId ? 'none' : c.ai === 'yes' ? 'ai' : 'sealed')

function start(today) {
  return tidy({
    ...defaultState().settings.training,
    age: '24',
    gender: 'Woman',
    goal: 'Build muscle',
    experience: 'Some experience',
    picked: { goal: true, gender: true, experience: true },
    onboardingReason: 'time',
    onboardingBarriers: [...REASON_BARRIERS.time],
    triedBefore: ['videos'],
    targetBy: 'summer',
    variety: 'balanced',
    trainingTime: 'evening',
    firstSession: 'later',
    sports: [],
    wantsSport: false,
    photoCapsule: capsuleFor('sealed', today),
    story: { why: 0, who: 'partner', wear: ['crop'], hide: [1], long: 'year' },
  })
}

// The ending: the date questions, the imagine and the paywall.
const endingOf = (p) => ['target', ...(p.targetBy === 'event' ? ['target-event'] : []), 'target-moment', ...endingSteps(p), 'paywall-plans']
// Everything, with the look-over (it needs real photos) cut to its consent screen.
const wholeOf = (p) => onboardingSteps(p, { previewPaywall: true }).filter((s) => !CAPSULE_REVIEW_STEPS.slice(1).includes(s))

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

/** The camera, standing in: three empty frames and the button that seals them. */
function CameraStandIn({ onSeal, onBack }) {
  return (
    <div className="ink">
      <div className="ink-frame">
        <div className="ink-head">
          <button type="button" className="ink-round" aria-label="Back" onClick={onBack}>
            <Svg d="M15 5l-7 7 7 7" width={2.2} />
          </button>
          <span />
          <span className="ink-spacer" />
        </div>
        <div className="ink-body">
          <p className="ink-kicker">Day one</p>
          <h1 className="ink-title">Front, side, back.</h1>
          <div className="flow-frames">
            {['Front', 'Side', 'Back'].map((v) => (
              <span key={v}>
                <i />
                {v}
              </span>
            ))}
          </div>
          <p className="flow-note">The real app opens the camera here. In this demo, the capsule seals stand-in photos.</p>
        </div>
        <div className="ink-foot">
          <button type="button" className="ink-cta" onClick={onSeal}>
            Continue
          </button>
        </div>
      </div>
    </div>
  )
}

function Demo() {
  const today = useMemo(todayKey, [])
  const [p, setP] = useState(() => start(today))
  const [mode, setMode] = useState('ending')
  const [step, setStep] = useState('target')
  const [name, setName] = useState('Sam')
  const [goalMode, setGoalMode] = useState('target')
  const [weeklyGoal, setWeeklyGoal] = useState(3)
  const [open, setOpen] = useState(true)
  const [turn, setTurn] = useState(0)
  const [valid, setValid] = useState(true)
  const listOf = (from, m = mode) => (m === 'ending' ? endingOf(from) : wholeOf(from))
  const steps = listOf(p)
  const at = steps.includes(step) ? step : steps[0]
  const teen = isTeen(p)
  const change = (patch) => setP((was) => tidy({ ...was, ...patch }))
  const tell = (patch) => change({ story: { ...p.story, ...patch } })
  const flipWear = (id) => {
    const wear = p.story.wear || []
    tell({ wear: wear.includes(id) ? wear.filter((x) => x !== id) : [...wear, id] })
  }
  const go = (to, from = p, m = mode) => {
    const list = listOf(from, m)
    setStep(list.includes(to) ? to : list[0])
    setTurn((n) => n + 1)
  }
  const onward = (from = p) => {
    const list = listOf(from)
    go(list[list.indexOf(at) + 1] || list[0], from)
  }
  const play = (m) => {
    setMode(m)
    go(m === 'ending' ? 'target' : 'welcome', p, m)
    setOpen(false)
  }
  const random = () => {
    const next = tidy({
      ...p,
      age: any(AGES)[0],
      gender: any(GENDERS)[0],
      goal: any(GOALS)[0],
      experience: any(LIFTED)[0],
      targetBy: any(TARGET_OPTIONS)[0],
      onboardingReason: any(REASON_OPTIONS)[0],
      story: { why: any([0, 1, 2, 3]), hide: any([[0], [1], [2], [0, 1], [1, 2], [0, 1, 2], [NONE_INDEX]]), long: any(LONG_OPTIONS)[0], wear: [] },
    })
    next.targetEvent = any(eventOptions(next))[0]
    next.story = { ...next.story, who: any(whoOptions(next))[0], wear: [any(wearOptions(next))[0]] }
    const sport = any(SPORT)[0]
    Object.assign(next, sport === 'none' ? { sports: [], wantsSport: false } : { sports: [sport], wantsSport: true, sportPriority: sport === 'soccer' ? 'sport' : 'balanced' })
    if (!teen) next.photoCapsule = capsuleFor(any(CAPSULE)[0], today)
    setP(tidy(next))
    go(at, tidy(next))
  }
  useEffect(() => {
    if (!open) document.querySelector('.demo-phone h1')?.focus({ preventScroll: true })
  }, [open])
  const sport = p.sports?.[0] || 'none'
  const index = steps.indexOf(at)
  return (
    <main className="demo flow" data-open={open}>
      <section className="demo-panel" aria-label="Answers">
        <header>
          <h1>Tally onboarding</h1>
          <button type="button" onClick={random}>
            Surprise me
          </button>
        </header>
        <p className="flow-lede">Pick the answers, then play the ending or the whole first run. Every screen is the real app.</p>
        <div className="flow-modes">
          <button type="button" aria-pressed={mode === 'ending'} onClick={() => play('ending')}>
            Play the ending
          </button>
          <button type="button" aria-pressed={mode === 'whole'} onClick={() => play('whole')}>
            Play the whole onboarding
          </button>
        </div>
        <Chips label="Age" options={AGES} value={p.age} onPick={(age) => change({ age })} />
        <Chips label="Gender" options={GENDERS} value={p.gender} onPick={(gender) => change({ gender, picked: { ...p.picked, gender: true } })} />
        <Chips label="Goal" options={GOALS.filter(([id]) => !teen || id !== 'Lose weight')} value={p.goal} onPick={(goal) => change({ goal })} />
        <Chips label="Lifted before" options={LIFTED} value={p.experience} onPick={(experience) => change({ experience })} />
        <Chips
          label="Sport"
          options={SPORT}
          value={sport}
          onPick={(id) => change(id === 'none' ? { sports: [], wantsSport: false, sportPriority: undefined } : { sports: [id], wantsSport: true, sportPriority: id === 'soccer' ? 'sport' : 'balanced' })}
        />
        <Chips label="Variety" options={VARIETY_OPTIONS.map(([id, title]) => [id, title])} value={p.variety} onPick={(variety) => change({ variety })} />
        <Chips label="What brought them" options={REASON_OPTIONS.map(([id, label]) => [id, label])} value={p.onboardingReason} onPick={(id) => change({ onboardingReason: id, onboardingBarriers: [...REASON_BARRIERS[id]] })} />
        <Chips label="Date in mind" options={TARGET_OPTIONS} value={p.targetBy} onPick={(targetBy) => change({ targetBy })} />
        {p.targetBy === 'event' && <Chips label="Which event" options={eventOptions(p)} value={p.targetEvent} onPick={(targetEvent) => change({ targetEvent })} />}
        <Chips label={teen ? 'Most excited about' : 'Why it matters'} options={reasonOptions(p).map(([text], i) => [i, text])} value={p.story.why} onPick={(why) => tell({ why })} />
        <Chips label="Who it’s for" options={whoOptions(p)} value={p.story.who} onPick={(who) => tell({ who })} />
        <Chips label="What they’d love to wear (first pick sets the scene)" options={wearOptions(p)} value={p.story.wear} onPick={flipWear} />
        {!teen && (
          <>
            <Chips
              label="What’s been in the way"
              options={avoidOptions(p).map((m, i) => [i, m.answer])}
              value={p.story.hide}
              onPick={(i) => tell({ hide: toggleAvoid(p.story.hide, i).length ? toggleAvoid(p.story.hide, i) : [i] })}
            />
            <Chips label="How long it’s mattered" options={LONG_OPTIONS} value={p.story.long} onPick={(long) => tell({ long })} />
            <Chips label="Photo time capsule" options={CAPSULE} value={capsuleKind(p.photoCapsule)} onPick={(kind) => change({ photoCapsule: capsuleFor(kind, today) })} />
          </>
        )}
        <Chips label="First workout" options={FIRST} value={p.firstSession} onPick={(firstSession) => change({ firstSession })} />
        <fieldset>
          <legend>Name</legend>
          <input className="flow-name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} aria-label="Name" />
        </fieldset>
        <Chips label={`Jump to (${mode === 'ending' ? 'the ending' : 'the whole onboarding'}, ${steps.length} screens)`} options={steps.map((id) => [id, NAMES[id] || id])} value={at} onPick={(id) => { go(id); setOpen(false) }} />
        <div className="demo-play">
          <button type="button" onClick={() => play(mode)}>
            Play from the start
          </button>
        </div>
      </section>
      <button type="button" className="demo-change" onClick={() => setOpen(true)}>
        Change answers
      </button>
      <section className="demo-phone" aria-label="The app">
        <p className="flow-where" aria-live="polite">
          {index + 1} / {steps.length} · {NAMES[at] || at}
        </p>
        {at === 'photos' ? (
          <CameraStandIn
            onBack={() => go('capsule')}
            onSeal={() => {
              const next = tidy({ ...p, photoCapsule: { ...capsuleFor('sealed', today), ai: undefined } })
              setP(next)
              go('capsule-sealed', next)
            }}
          />
        ) : (
          <InkOnboarding
            key={`${turn}`}
            step={at}
            steps={steps}
            profile={p}
            name={name}
            setName={setName}
            today={today}
            now={Date.now()}
            goalMode={goalMode}
            weeklyGoal={weeklyGoal}
            setGoalMode={setGoalMode}
            setWeeklyGoal={setWeeklyGoal}
            set={change}
            setP={(next) => setP((was) => tidy(typeof next === 'function' ? next(was) : next))}
            choose={(patch) => {
              const next = tidy({ ...p, ...patch })
              setP(next)
              onward(next)
            }}
            goTo={(to) => go(to)}
            onPrimary={() => (at === 'ready-demo' ? play(mode) : onward())}
            onNext={() => onward()}
            onSubscribe={() => onward()}
            onBack={index ? () => go(steps[index - 1]) : null}
            pickAge={(group, band) => {
              const age = { '13-17': '15', 18: '24', 30: '37', 45: '52', 60: '66' }[group === '13-17' ? '13-17' : band]
              if (age) change({ age })
            }}
            checkingAge={false}
            environmentValid={valid}
            setEnvironmentValid={setValid}
            startsNow={p.firstSession === 'now'}
            manualEntry={p.manualEntry || {}}
            manualValid
            onPhotos={() => go('photos')}
            onSkip={() => onward()}
            finishPhotos={() => onward()}
            state={defaultState()}
          />
        )}
      </section>
    </main>
  )
}

// The two screens that read the app's data get a stand-in that saves nothing.
const DEMO_APP = {
  state: defaultState(),
  today: todayKey(),
  photoPreviews: {},
  saveCheckin: async () => {},
  toast: () => {},
  dispatch: () => {},
}

// As in main.jsx: images shimmer until they load, so mark them once they have.
document.addEventListener('load', (e) => e.target instanceof HTMLImageElement && (e.target.dataset.loaded = 'load'), true)
document.addEventListener('error', (e) => e.target instanceof HTMLImageElement && (e.target.dataset.loaded = 'error'), true)
const settle = (img) => img.complete && img.naturalWidth && (img.dataset.loaded = 'load')
new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === 'attributes' && record.target instanceof HTMLImageElement) {
      delete record.target.dataset.loaded
      settle(record.target)
      continue
    }
    for (const node of record.addedNodes) {
      if (node instanceof HTMLImageElement) settle(node)
      else if (node instanceof Element) node.querySelectorAll('img:not([data-loaded])').forEach(settle)
    }
  }
}).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] })

ReactDOM.createRoot(document.getElementById('root')).render(
  <AppContext.Provider value={DEMO_APP}>
    <Demo />
  </AppContext.Provider>,
)
