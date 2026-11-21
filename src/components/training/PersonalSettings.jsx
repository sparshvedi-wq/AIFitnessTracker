import { useState } from 'react'
import ConfirmDialog from '../ConfirmDialog.jsx'
import Modal from '../Modal.jsx'
import Icon from '../Icon.jsx'
import { useApp } from '../../store/AppContext.jsx'
import { displayOf } from '../../lib/preferences.js'
import { Toggle } from '../Ink.jsx'
import { profileOf } from '../../lib/planner.js'
import PlaceEditor from './PlaceEditor.jsx'
import { MAX_PLACES, placeSummary, placesOf } from '../../lib/places.js'
import { Choice, Field } from './Fields.jsx'
import { MUSCLES, findExercise } from '../../lib/exercises.js'
import { count } from '../../lib/presentation.js'
import { exerciseSignals, learnedSummary, resetEvent } from '../../lib/engine/learning.js'
import { AGE_OPTIONS, ageProfile, checkAgeChoice } from '../../lib/ai-privacy.js'

const VARIETY = [
  ['familiar', 'Mostly familiar', 'Keeps to exercises you know'],
  ['balanced', 'Balanced', 'Now and then, one new option'],
  ['more', 'More variety', 'Tries new options more often'],
]

export default function PersonalSettings({ onClose, onEvents, onSetup }) {
  const { state, dispatch, toast, today } = useApp()
  const [display, setDisplay] = useState(() => displayOf(state))
  const learned = [...exerciseSignals(state, { now: Date.now(), today }).values()]
    .map((signal) => ({ signal, lines: learnedSummary(signal) }))
    .filter((l) => l.lines.length)
    .sort((a, b) => (findExercise(a.signal.exId)?.name || '').localeCompare(findExercise(b.signal.exId)?.name || ''))
  const [training, setTraining] = useState(() => profileOf(state))
  const [editingPlace, setEditingPlace] = useState(null)
  const places = placesOf(training)
  const [discarding, setDiscarding] = useState(false)
  const [checkingAge, setCheckingAge] = useState(false)
  const pickAge = async (selected) => {
    setCheckingAge(true)
    try {
      const { ageGroup, limited } = await checkAgeChoice(selected)
      setTraining((profile) => ageProfile(profile, ageGroup))
      if (limited) toast('The age check couldn’t finish. You can keep training and try again.', 'info')
    } finally {
      setCheckingAge(false)
    }
  }
  const save = (after = onClose) => {
    dispatch({
      type: 'UPDATE_SETTINGS',
      patch: { display, training },
    })
    toast('Preferences saved')
    after()
  }
  const dirty =
    JSON.stringify(display) !== JSON.stringify(displayOf(state)) ||
    JSON.stringify(training) !== JSON.stringify(profileOf(state))
  const close = () => (dirty ? setDiscarding(true) : onClose())
  return (
    <>
      <Modal
        open
        onClose={close}
        title="Training preferences"
        footer={
          <button className="btn-primary w-full" disabled={checkingAge} onClick={() => save()}>
            Save changes
          </button>
        }
      >
        <div className="mt-2 divide-y divide-line">
          <button className="list-row" onClick={() => (dirty ? save(onSetup) : onSetup())}>
            <span className="icon-tile">
              <Icon name="target" size={20} />
            </span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold">Your setup</span>
              <span className="mt-1 block text-[12px] text-muted">Goal, sport, usual time</span>
            </span>
            <Icon name="chevronRight" size={16} />
          </button>
          <button className="list-row" onClick={() => (dirty ? save(onEvents) : onEvents())}>
            <span className="icon-tile">
              <Icon name="sport" size={20} />
            </span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold">Your events</span>
              <span className="mt-1 block text-[12px] text-muted">Games, trips and busy days</span>
            </span>
            <Icon name="chevronRight" size={16} />
          </button>
          <Panel
            icon="home"
            title="Places"
            detail={`${places.length} places · usual: ${places.find((x) => x.id === training.location)?.name || 'Gym'}`}
          >
            <p className="text-[13px] leading-relaxed text-muted">Plans only use what each place has.</p>
            <div className="mt-3 divide-y divide-line rounded-2xl bg-surface2 px-3">
              {places.map((place) => (
                <button
                  key={place.id}
                  className="list-row min-h-16"
                  onClick={() => setEditingPlace(place.id)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[15px] font-semibold">
                      {place.name}
                      {place.id === training.location && <span className="badge">Usual</span>}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-muted">
                      {placeSummary(place)}
                    </span>
                  </span>
                  <Icon name="chevronRight" size={16} className="shrink-0 text-faint" />
                </button>
              ))}
            </div>
            {places.length < MAX_PLACES + 3 && (
              <button className="btn-secondary mt-3 w-full" onClick={() => setEditingPlace('new')}>
                <Icon name="plus" size={16} />
                Add a place
              </button>
            )}
          </Panel>
          <Panel
            icon="settings"
            title="Movement comfort"
            detail={
              training.avoidMuscles.length
                ? `${count(training.avoidMuscles.length, 'area')} to avoid`
                : 'Nothing flagged'
            }
          >
            <Field label="Areas to avoid loading">
              <div className="grid grid-cols-2 gap-2">
                {MUSCLES.filter((m) => !['Cardio', 'Mobility'].includes(m)).map((m) => (
                  <Choice
                    key={m}
                    value={m}
                    selected={training.avoidMuscles.includes(m)}
                    onClick={() =>
                      setTraining((p) => ({
                        ...p,
                        avoidMuscles: p.avoidMuscles.includes(m)
                          ? p.avoidMuscles.filter((v) => v !== m)
                          : [...p.avoidMuscles, m],
                      }))
                    }
                  />
                ))}
              </div>
            </Field>
            <p className="mt-3 text-[12px] text-muted">These areas stay out of every plan.</p>
            <Option
              label="Quiet training everywhere"
              detail="No jumping anywhere. Or set it per place."
              checked={Boolean(training.quiet)}
              onChange={(quiet) => setTraining((p) => ({ ...p, quiet }))}
            />
          </Panel>
          <Panel
            icon="repeat"
            title="Variety & what Tally has learned"
            detail={`${VARIETY.find((v) => v[0] === (training.variety || 'balanced'))[1]}${learned.length ? ` · ${count(learned.length, 'exercise')} learned` : ''}`}
          >
            <Field label="How often to try new exercises">
              <div className="space-y-2">
                {VARIETY.map(([value, label, hint]) => (
                  <div key={value}>
                    <Choice
                      value={value}
                      selected={(training.variety || 'balanced') === value}
                      onClick={() => setTraining((p) => ({ ...p, variety: value }))}
                    >
                      <span className="block font-semibold">{label}</span>
                      <span className="block text-[12px] font-normal text-muted">{hint}</span>
                    </Choice>
                  </div>
                ))}
              </div>
            </Field>
            {learned.length > 0 ? (
              <>
                <p className="mt-4 text-[13px] text-muted">
                  From your answers and the swaps and skips you made. Reset any of it.
                </p>
                <div className="mt-2 divide-y divide-line rounded-2xl bg-surface2 px-3">
                  {learned.map(({ signal, lines }) => (
                    <div key={signal.exId} className="flex min-h-14 items-start gap-3 py-3">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold">
                          {findExercise(signal.exId, state.customExercises)?.name || signal.exId}
                        </span>
                        <span className="mt-0.5 block text-[12px] text-muted">{lines[0].text}</span>
                      </span>
                      <button
                        className="text-link shrink-0"
                        onClick={() => {
                          dispatch({ type: 'LEARNING_EVENT', event: resetEvent({ exId: signal.exId, at: Date.now() }) })
                          toast('Reset', 'info')
                        }}
                      >
                        Reset
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  className="btn-ghost mt-2 w-full"
                  onClick={() => {
                    dispatch({ type: 'LEARNING_EVENT', event: resetEvent({ exId: '*', at: Date.now() }) })
                    toast('Learned exercise preferences reset', 'info')
                  }}
                >
                  Reset everything learned
                </button>
              </>
            ) : (
              <p className="mt-4 text-[13px] text-muted">Nothing learned yet. Answers and swaps show up here.</p>
            )}
          </Panel>
          <Panel icon="user" title="Age group" detail="Optional AI features require an adult age selection">
            <fieldset disabled={checkingAge}>
              <div className="grid grid-cols-3 gap-2">
                {AGE_OPTIONS.map(([id, label]) => (
                  <Choice key={id} value={id} selected={training.onboardingAgeConfirmed && training.ageGroup === id}
                    onClick={() => pickAge(id)}>{label}</Choice>
                ))}
              </div>
              {checkingAge && <p role="status" className="mt-2 text-[13px] text-muted">Checking age range…</p>}
            </fieldset>
          </Panel>
          <Panel icon="monitor" title="Display" detail="Text, motion & metrics">
            <Option
              label="Hide body metrics"
              detail="Hides score, bodyweight and photo prompts."
              checked={display.metricLight}
              onChange={(metricLight) => setDisplay({ ...display, metricLight })}
            />
            <Option
              label="Larger text"
              detail="Larger text and touch controls."
              checked={display.largeText}
              onChange={(largeText) => setDisplay({ ...display, largeText })}
            />
            <Option
              label="Reduce motion"
              detail="Also follows your device’s motion setting."
              checked={display.reducedMotion}
              onChange={(reducedMotion) => setDisplay({ ...display, reducedMotion })}
            />
          </Panel>
          {(Object.keys(training.replacements || {}).length > 0 ||
            training.excludedExercises?.length > 0) && (
            <Panel
              icon="repeat"
              title="Exercise choices"
              detail={[
                training.excludedExercises?.length &&
                  count(training.excludedExercises.length, 'exercise') + ' not suggested',
                Object.keys(training.replacements || {}).length &&
                  count(Object.keys(training.replacements).length, 'swap') + ' remembered',
              ]
                .filter(Boolean)
                .join(' · ')}
            >
              {training.excludedExercises?.length > 0 && (
                <Field label="Not suggested">
                  <div className="divide-y divide-line rounded-2xl bg-surface2 px-3">
                    {training.excludedExercises.map((id) => (
                      <div key={id} className="flex min-h-12 items-center gap-3">
                        <span className="min-w-0 flex-1 text-[14px]">{findExercise(id)?.name || id}</span>
                        <button
                          className="text-link"
                          onClick={() =>
                            setTraining((p) => ({
                              ...p,
                              excludedExercises: p.excludedExercises.filter((v) => v !== id),
                            }))
                          }
                        >
                          Allow again
                        </button>
                      </div>
                    ))}
                  </div>
                </Field>
              )}
              {Object.keys(training.replacements || {}).length > 0 && (
                <>
                  <p className="mt-4 text-[13px] text-muted">Swaps you chose to keep for future plans.</p>
                  <button
                    className="btn-secondary mt-3 w-full"
                    onClick={() => setTraining({ ...training, replacements: {} })}
                  >
                    Clear swaps
                  </button>
                </>
              )}
            </Panel>
          )}
        </div>
      </Modal>
      {editingPlace && (
        <PlaceEditor
          profile={training}
          placeId={editingPlace === 'new' ? null : editingPlace}
          unit={state.settings.weightUnit}
          onClose={() => setEditingPlace(null)}
          onSave={(next) => {
            setTraining(next)
            setEditingPlace(null)
          }}
        />
      )}
      <ConfirmDialog
        open={discarding}
        title="Discard preference changes?"
        message="Your saved preferences will stay as they are."
        confirmLabel="Discard changes"
        onConfirm={onClose}
        onClose={() => setDiscarding(false)}
      />
    </>
  )
}
function Panel({ icon, title, detail, children }) {
  return (
    <details className="preference-panel">
      <summary className="list-row cursor-pointer list-none">
        <span className="icon-tile">
          <Icon name={icon} size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">{title}</span>
          <span className="mt-1 block text-[12px] text-muted">{detail}</span>
        </span>
        <Icon name="chevronDown" size={16} className="text-faint" />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  )
}
function Option({ label, detail, checked, onChange }) {
  return (
    <div className="flex min-h-16 items-start gap-3 py-3">
      <span className="min-w-0 flex-1 text-[14px] font-semibold">
        {label}
        <span className="mt-1 block text-[12px] font-normal leading-relaxed text-muted">{detail}</span>
      </span>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  )
}
