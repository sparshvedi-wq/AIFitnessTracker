import { useState } from 'react'
import ConfirmDialog from '../ConfirmDialog.jsx'
import Modal from '../Modal.jsx'
import Icon from '../Icon.jsx'
import { useApp } from '../../store/AppContext.jsx'
import { Toggle } from '../Ink.jsx'
import { profileOf } from '../../lib/planner.js'
import PlaceEditor from './PlaceEditor.jsx'
import { MAX_PLACES, placesOf } from '../../lib/places.js'
import { Choice, Field } from './Fields.jsx'
import { MUSCLES, findExercise } from '../../lib/exercises.js'
import { exerciseSignals, learnedSummary, resetEvent } from '../../lib/engine/learning.js'
import { SETTINGS_AGE_OPTIONS, ageProfile, checkAgeChoice } from '../../lib/ai-privacy.js'

const VARIETY = [
  ['familiar', 'Keep it the same'],
  ['balanced', 'Change it a little'],
  ['more', 'Change it a lot'],
]

export default function PersonalSettings({ onClose, onEvents, onSetup, showPlaces = false }) {
  const { state, dispatch, toast, today } = useApp()
  const learned = [...exerciseSignals(state, { now: Date.now(), today }).values()]
    .map((signal) => ({ signal, lines: learnedSummary(signal) }))
    .filter((l) => l.lines.length)
    .sort((a, b) =>
      (findExercise(a.signal.exId)?.name || '').localeCompare(findExercise(b.signal.exId)?.name || ''),
    )
  const [training, setTraining] = useState(() => profileOf(state))
  const [editingPlace, setEditingPlace] = useState(null)
  const places = placesOf(training)
  const [discarding, setDiscarding] = useState(false)
  const [checkingAge, setCheckingAge] = useState(false)
  const pickAge = async (selected) => {
    setCheckingAge(true)
    try {
      const { ageGroup, limited } = await checkAgeChoice(selected)
      // Apple's age range can still say under 13: that closes the app at once.
      if (ageGroup === 'under-13') {
        dispatch({
          type: 'UPDATE_SETTINGS',
          patch: { training: { ...state.settings.training, ageGroup, onboardingAgeConfirmed: true, ageBlocked: true } },
        })
        return
      }
      setTraining((profile) => ageProfile(profile, ageGroup))
      if (limited) toast('The age check didn’t finish. Try again later.', 'info')
    } finally {
      setCheckingAge(false)
    }
  }
  const save = (after = onClose) => {
    dispatch({
      type: 'UPDATE_SETTINGS',
      patch: { training },
    })
    toast('Saved')
    after()
  }
  const dirty = JSON.stringify(training) !== JSON.stringify(profileOf(state))
  const close = () => (dirty ? setDiscarding(true) : onClose())
  return (
    <>
      <Modal
        open
        onClose={close}
        title="Training"
        footer={
          <button className="btn-primary w-full" disabled={checkingAge} onClick={() => save()}>
            Save
          </button>
        }
      >
        <div className="mt-2 divide-y divide-line">
          <button className="list-row" onClick={() => (dirty ? save(onSetup) : onSetup())}>
            <span className="icon-tile">
              <Icon name="target" size={20} />
            </span>
            <span className="flex-1">
              <span className="block text-[17px] font-bold">Your plan</span>
            </span>
            <Icon name="chevronRight" size={16} />
          </button>
          <button className="list-row" onClick={() => (dirty ? save(onEvents) : onEvents())}>
            <span className="icon-tile">
              <Icon name="sport" size={20} />
            </span>
            <span className="flex-1">
              <span className="block text-[17px] font-bold">Events</span>
            </span>
            <Icon name="chevronRight" size={16} />
          </button>
          <Panel icon="home" title="Places" open={showPlaces}>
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
          <Panel icon="settings" title="Injuries">
            <Field label="Leave these alone">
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
            <Option
              label="No jumping"
              checked={Boolean(training.quiet)}
              onChange={(quiet) => setTraining((p) => ({ ...p, quiet }))}
            />
          </Panel>
          <Panel icon="repeat" title="Variety">
            <Field label="Your exercises">
              <div className="space-y-2">
                {VARIETY.map(([value, label]) => (
                  <div key={value}>
                    <Choice
                      value={value}
                      selected={(training.variety || 'balanced') === value}
                      onClick={() => setTraining((p) => ({ ...p, variety: value }))}
                    >
                      {label}
                    </Choice>
                  </div>
                ))}
              </div>
            </Field>
            {learned.length > 0 && (
              <>
                <div className="mt-4 divide-y divide-line rounded-2xl bg-surface2 px-3">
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
                          dispatch({
                            type: 'LEARNING_EVENT',
                            event: resetEvent({ exId: signal.exId, at: Date.now() }),
                          })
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
                    toast('Reset', 'info')
                  }}
                >
                  Reset all
                </button>
              </>
            )}
          </Panel>
          <Panel icon="user" title="Age">
            <fieldset disabled={checkingAge}>
              <div className="grid grid-cols-2 gap-2">
                {SETTINGS_AGE_OPTIONS.map(([id, label]) => (
                  <Choice
                    key={id}
                    value={id}
                    selected={training.onboardingAgeConfirmed && training.ageGroup === id}
                    onClick={() => pickAge(id)}
                  >
                    {label}
                  </Choice>
                ))}
              </div>
              {checkingAge && (
                <p role="status" className="mt-2 text-[13px] text-muted">
                  Checking age range…
                </p>
              )}
            </fieldset>
          </Panel>
          {(Object.keys(training.replacements || {}).length > 0 ||
            training.excludedExercises?.length > 0) && (
            <Panel icon="repeat" title="Exercises I don’t want">
              {training.excludedExercises?.length > 0 && (
                <Field label="Never">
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
                          Allow
                        </button>
                      </div>
                    ))}
                  </div>
                </Field>
              )}
              {Object.keys(training.replacements || {}).length > 0 && (
                <>
                  <button
                    className="btn-secondary mt-3 w-full"
                    onClick={() => setTraining({ ...training, replacements: {} })}
                  >
                    Forget my swaps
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
        title="Leave without saving?"
        message="Your changes will be lost."
        confirmLabel="Leave"
        onConfirm={onClose}
        onClose={() => setDiscarding(false)}
      />
    </>
  )
}
function Panel({ icon, title, open = false, children }) {
  return (
    <details className="preference-panel" open={open || undefined}>
      <summary className="list-row cursor-pointer list-none">
        <span className="icon-tile">
          <Icon name={icon} size={20} />
        </span>
        <span className="min-w-0 flex-1 text-[17px] font-bold">{title}</span>
        <Icon name="chevronDown" size={16} className="text-faint" />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  )
}
function Option({ label, checked, onChange }) {
  return (
    <div className="mt-3 flex min-h-14 items-center gap-3">
      <span className="min-w-0 flex-1 text-[17px] font-bold">{label}</span>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  )
}
