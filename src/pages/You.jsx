// You: your goal, how the app looks, your plan, and the one home for settings.

import { useRef, useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { shortLabel } from '../lib/date.js'
import { fmtNum } from '../lib/workout.js'
import { exportWithPhotoFallback, importData, pickNativeBackup } from '../lib/backup.js'
import { isNativeApp } from '../lib/native.js'
import { isAdult } from '../lib/ai-privacy.js'
import Icon from '../components/Icon.jsx'
import Modal from '../components/Modal.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import { LineChart, Segmented, Toggle } from '../components/Ink.jsx'
import { bodyweights } from '../components/workout/useStartWorkout.js'
import { displayOf, hasTrainingTarget } from '../lib/preferences.js'
import { eraseLocalState } from '../lib/storage.js'
import { HEALTH_NOTICE, InfoButton } from '../components/AppInformation.jsx'
import { profileOf } from '../lib/planner.js'
import { resolvePlace } from '../lib/places.js'
import { SPORTS } from '../lib/sports.js'
import { recordBook } from '../lib/personal-records.js'
import { showsWeight } from '../lib/home-cards.js'
import { NameSheet, WeeklySheet, WeightSheet } from '../components/dash/Sheets.jsx'
import { figureFor } from '../components/dash/HomeHero.jsx'
import LookSheet from '../components/dash/LookSheet.jsx'
import CardsSheet from '../components/dash/CardsSheet.jsx'
import CapsuleCard from '../components/dash/CapsuleCard.jsx'

const GOAL_NAME = { 'General fitness': 'Feel fitter' }

export default function You({ nav }) {
  const { state, dispatch, toast, today, restoreBackup: restoreStateFromBackup } = useApp()
  const { settings } = state
  const unit = settings.weightUnit
  const goal = settings.workout.weeklyGoal
  const hasTarget = hasTrainingTarget(settings)
  const display = displayOf(state)
  const fileRef = useRef(null)
  const [sheet, setSheet] = useState(null) // 'name' | 'look' | 'cards' | 'plan' | 'weekly' | 'weights' | 'weight' | 'settings'
  const [pendingImport, setPendingImport] = useState(null)
  const [restoring, setRestoring] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [erasing, setErasing] = useState(false)
  const [testingReset, setTestingReset] = useState(null)

  const update = (patch) => dispatch({ type: 'UPDATE_SETTINGS', patch })
  const updateWorkout = (patch) => update({ workout: { ...settings.workout, ...patch } })
  const updateDisplay = (patch) => update({ display: { ...display, ...patch } })

  const weights = bodyweights(state.metrics).filter((w) => w.date <= today)
  const bw = weights.at(-1)
  const records = recordBook(state.workouts, state.personalRecords || [], unit, today).length
  const profile = profileOf(state)
  const sportNames = profile.sports.map((id) => SPORTS.find((x) => x.id === id)?.name).filter(Boolean)
  const time = profile.flexibleTime ? 'Varies' : `${profile.minutes} min`
  const close = () => setSheet(null)
  const leave = (open) => () => {
    close()
    open()
  }
  const plan = [
    ['Time', time, leave(() => nav.openProfile('time'))],
    ['Days a week', hasTarget ? goal : 'Any', () => setSheet('weekly')],
    ['Place', resolvePlace(profile, profile.location).name, leave(() => nav.openPersonal('places'))],
    ['Level', profile.experience, leave(() => nav.openProfile('experience'))],
    ['Sport', sportNames.join(', ') || 'None', leave(() => nav.openProfile('sports'))],
    ['Events', '', leave(() => nav.openEvents())],
    ['Injuries and more', '', leave(nav.openPersonal)],
  ]

  function handleFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    importData(file)
      .then(setPendingImport)
      .catch((err) => toast(err.message || 'That backup couldn’t be opened', 'error'))
    e.target.value = ''
  }

  async function restoreBackup() {
    if (restoring) return
    if (!isNativeApp()) {
      fileRef.current?.click()
      return
    }
    try {
      const data = await pickNativeBackup()
      if (data) setPendingImport(data)
    } catch (error) {
      toast(error.message || 'That backup couldn’t be opened', 'error')
    }
  }

  return (
    <div className="animate-fade-in">
      <button
        className="flex w-full items-center gap-3 text-left"
        onClick={() => setSheet('name')}
        aria-label="Change your name"
      >
        <h1 className="big dash-title min-w-0 truncate !pb-1.5">{settings.name || 'You'}</h1>
        <Icon name="edit" size={18} className="mt-1 shrink-0 text-muted" />
      </button>
      <button
        className="dash-panel h-[160px]"
        onClick={() => nav.openProfile('goal')}
        aria-label="Change your goal"
      >
        <span className="big block max-w-[55%] text-[clamp(32px,10.3vw,40px)] leading-[0.98]">
          {GOAL_NAME[settings.training.goal] || settings.training.goal}
        </span>
        <img className="panel-figure" src={figureFor(settings.training.goal)} alt="" />
      </button>

      {!display.metricLight && isAdult(profile) && <CapsuleCard onPhotos={() => nav.openCheckins()} />}

      <div className="dash-rows">
        <button onClick={() => setSheet('look')}>
          Your look
          <i className="ml-auto h-6 w-6 rounded-full" style={{ background: 'rgb(var(--panel))' }} />
        </button>
        <button onClick={() => setSheet('cards')}>Your Home</button>
        <button onClick={() => setSheet('plan')}>
          <span>Your plan</span>
          <em>{time}</em>
        </button>
      </div>
      <div className="dash-rows">
        {/* Someone under 18 sees this only if they logged a weight themselves. */}
        {!display.metricLight && (showsWeight(state) || bw) && (
          <button onClick={() => setSheet(weights.length > 1 ? 'weights' : 'weight')}>
            <span>Weight</span>
            <em>{bw ? `${fmtNum(bw.value)} ${unit}` : ''}</em>
          </button>
        )}
        <button onClick={() => nav.go('progress', 'lifts')}>
          <span>Best lifts</span>
          <em>{records || ''}</em>
        </button>
        {!display.metricLight && isAdult(profile) && (
          <button onClick={() => nav.openCheckins()}>Photos</button>
        )}
      </div>
      <div className="dash-rows">
        <button onClick={() => setSheet('settings')}>Settings</button>
      </div>

      {sheet === 'name' && (
        <NameSheet onClose={close} name={settings.name} onSave={(name) => update({ name })} />
      )}
      {sheet === 'look' && <LookSheet onClose={close} />}
      {sheet === 'cards' && <CardsSheet onClose={close} />}
      <Modal open={sheet === 'plan'} onClose={close} title="Your plan">
        <div className="dash-rows mb-2 !bg-surface2">
          {plan.map(([label, value, open]) => (
            <button key={label} onClick={open}>
              <span>{label}</span>
              <em>{value}</em>
            </button>
          ))}
        </div>
      </Modal>
      {sheet === 'weekly' && (
        <WeeklySheet
          onClose={close}
          goal={goal}
          mode={hasTarget ? 'target' : 'flexible'}
          onSave={(patch) => updateWorkout(patch)}
        />
      )}
      <Modal
        open={sheet === 'weights'}
        onClose={close}
        title="Weight"
        footer={
          <button className="btn-primary w-full" onClick={() => setSheet('weight')}>
            Add today’s weight
          </button>
        }
      >
        {bw && (
          <>
            <p className="big mt-2 text-[64px] leading-none">
              {fmtNum(bw.value)}
              <small>{unit}</small>
            </p>
            <div className="my-5">
              <LineChart values={weights.slice(-20).map((w) => w.value)} height={110} fill={false} />
              <div className="mt-1 flex justify-between text-[14px] font-semibold text-muted">
                <span>{shortLabel(weights.slice(-20)[0].date)}</span>
                <span>{shortLabel(bw.date)}</span>
              </div>
            </div>
          </>
        )}
      </Modal>
      {sheet === 'weight' && (
        <WeightSheet
          onClose={close}
          unit={unit}
          today={today}
          last={bw?.value}
          onSave={(date, v) => {
            dispatch({ type: 'SET_METRIC', date, patch: { weight: v, sampleWeight: false } })
            toast('Weight saved')
          }}
        />
      )}
      <Modal open={sheet === 'settings'} onClose={close} title="Settings">
        <Segmented
          className="mt-3"
          label="Units"
          value={unit}
          onChange={(weightUnit) => update({ weightUnit })}
          options={[
            ['lb', 'Pounds'],
            ['kg', 'Kilograms'],
          ]}
        />
        <div className="dash-rows !bg-surface2">
          {[
            ['Vibration', settings.workout.vibrate, (vibrate) => updateWorkout({ vibrate })],
            ['Sounds', settings.workout.sound, (sound) => updateWorkout({ sound })],
            ['Spoken cues', settings.workout.voice, (voice) => updateWorkout({ voice })],
            ['Keep screen on', settings.workout.keepAwake, (keepAwake) => updateWorkout({ keepAwake })],
            ['Bigger text', display.largeText, (largeText) => updateDisplay({ largeText })],
            ['Less motion', display.reducedMotion, (reducedMotion) => updateDisplay({ reducedMotion })],
            ['Hide weight and photos', display.metricLight, (metricLight) => updateDisplay({ metricLight })],
          ].map(([label, on, change]) => (
            <div key={label} className="justify-between">
              <span>{label}</span>
              <Toggle checked={Boolean(on)} onChange={change} label={label} />
            </div>
          ))}
        </div>
        <div className="dash-rows !bg-surface2">
          <button onClick={() => void exportWithPhotoFallback(state, toast)}>Save a backup</button>
          <button disabled={restoring} onClick={() => void restoreBackup()}>
            Restore a backup
          </button>
          <button className="text-danger" onClick={() => setConfirmReset(true)}>
            Erase everything
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFile}
          className="hidden"
        />
        {import.meta.env.DEV && (
          <details className="mt-3 rounded-[28px] bg-surface2 px-5">
            <summary className="cursor-pointer py-4 text-[14px] font-semibold">Testing tools</summary>
            <div className="list-row min-h-[60px] border-t border-line">
              <span className="min-w-0 flex-1 text-[15px]">Sample history</span>
              <Toggle
                checked={Boolean(state.sample)}
                label="Sample history"
                onChange={(on) => {
                  dispatch({ type: 'SET_SAMPLE', on })
                  toast(on ? 'Sample history added' : 'Sample history removed', 'info')
                }}
              />
            </div>
            {[
              ['onboarding', 'Reset to onboarding'],
              ['after-onboarding', 'Reset after onboarding'],
            ].map(([stage, label]) => (
              <button
                key={stage}
                onClick={() => setTestingReset(stage)}
                className="list-row border-t border-line"
              >
                {label}
              </button>
            ))}
          </details>
        )}
        <div className="mt-5 flex flex-wrap gap-x-5">
          <InfoButton page="privacy" publicLink />
          <InfoButton page="health" publicLink />
          <InfoButton page="support" publicLink />
        </div>
        <p className="mb-2 mt-2 text-[13px] leading-relaxed text-muted">{HEALTH_NOTICE}</p>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingImport)}
        title="Restore this backup?"
        message={`${pendingImport?.workouts?.length || 0} workouts, ${pendingImport?.routines?.length || 0} routines and ${pendingImport?.checkins?.length || 0} photo reviews. Replaces what’s on this device now.`}
        confirmLabel="Replace"
        onConfirm={() => {
          setRestoring(true)
          void restoreStateFromBackup(pendingImport)
            .then(() => toast('Backup restored'))
            .catch((error) => toast(error.message || 'The backup could not be restored.', 'error'))
            .finally(() => setRestoring(false))
        }}
        onClose={() => setPendingImport(null)}
      />
      <ConfirmDialog
        open={confirmReset}
        title="Erase all data?"
        message="Deletes Tally’s saved training, photo drafts, photos and preferences from this device. Backups you exported are yours to manage."
        confirmLabel="Erase"
        onConfirm={() => {
          setErasing(true)
          void eraseLocalState()
            .then(() => window.location.reload())
            .catch((error) => {
              setErasing(false)
              toast(error.message || 'Some data could not be erased. Please try again.', 'error')
            })
        }}
        onClose={() => setConfirmReset(false)}
      />
      <Modal open={erasing} onClose={() => {}} title="Erasing Tally data" maxWidth="max-w-sm">
        <p role="status" className="text-muted">
          This may take a moment.
        </p>
      </Modal>
      {import.meta.env.DEV && (
        <ConfirmDialog
          open={Boolean(testingReset)}
          title={testingReset === 'onboarding' ? 'Reset to onboarding?' : 'Reset after onboarding?'}
          message={`This clears workouts, active sessions, routines, custom exercises, check-ins and measurements on this device. ${testingReset === 'onboarding' ? 'Preferences also reset.' : 'Training preferences stay saved.'}`}
          confirmLabel="Reset test run"
          onConfirm={() => nav.resetTesting(testingReset)}
          onClose={() => setTestingReset(null)}
        />
      )}
    </div>
  )
}
