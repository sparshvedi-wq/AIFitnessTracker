// Equipment for one place (see lib/places.js): what's there, how heavy it
// goes, and whether training there should be quiet.
import './onboarding.css'
import { useEffect, useId, useState } from 'react'
import { HOME_EQUIPMENT } from '../../lib/planner.js'
import { GYM_EXTRAS, MORE_HOME_EQUIPMENT } from '../../lib/catalog/vocabulary.js'
import { BARBELL_MAX, DUMBBELL_SIZES, KETTLEBELL_SIZES, parseLoads } from '../../lib/preferences.js'
import { Choice, Field } from './Fields.jsx'
import { Toggle } from '../Ink.jsx'
import { EQUIPMENT_ICON } from './SetupVisuals.jsx'
import Icon from '../Icon.jsx'
import Modal from '../Modal.jsx'

export default function EnvironmentFields({
  place,
  onChange,
  unit,
  onValidityChange,
  compact = false,
  section = 'all',
  variant = 'list',
}) {
  const [pendingDumbbells, setPendingDumbbells] = useState(false)
  const [pendingKettlebells, setPendingKettlebells] = useState(false)
  const [quietHelp, setQuietHelp] = useState(false)
  const equipped = place.type === 'equipment'
  const showDumbbells = place.type === 'gym' || place.equipment.includes('Dumbbells')
  const showKettlebells = equipped && place.equipment.includes('Kettlebell')
  const showBarbell = equipped && place.equipment.includes('Barbell & rack')
  // A typed size that hasn't been added yet holds up saving.
  const pending = (showDumbbells && pendingDumbbells) || (showKettlebells && pendingKettlebells)
  useEffect(() => {
    onValidityChange?.(section === 'equipment' || !pending)
  }, [pending, onValidityChange, section])
  return (
    <>
      {equipped && ['all', 'equipment'].includes(section) && (
        <Field
          hideLabel={compact}
          label={
            compact
              ? 'Your home equipment'
              : `Equipment at ${place.name.toLowerCase() === 'home' ? 'home' : place.name}`
          }
        >
          {variant === 'icons' ? (
            <div className="equipment-icons" role="group" aria-label="Home equipment">
              {HOME_EQUIPMENT.map((value) => {
                const on = place.equipment.includes(value)
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={on}
                    className={`equipment-icon ${on ? 'is-on' : ''}`}
                    onClick={() =>
                      onChange({
                        equipment: on
                          ? place.equipment.filter((v) => v !== value)
                          : [...place.equipment, value],
                      })
                    }
                  >
                    <span className="equipment-icon-disc" aria-hidden="true">
                      <Icon name={EQUIPMENT_ICON[value]} size={28} strokeWidth={1.9} />
                      {on && (
                        <span className="equipment-icon-check">
                          <Icon name="check" size={12} strokeWidth={3.4} />
                        </span>
                      )}
                    </span>
                    <span className="equipment-icon-label">{value}</span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="equipment-options grid grid-cols-2 gap-2">
              {HOME_EQUIPMENT.map((value) => (
                <Choice
                  key={value}
                  value={value}
                  selected={place.equipment.includes(value)}
                  onClick={() =>
                    onChange({
                      equipment: place.equipment.includes(value)
                        ? place.equipment.filter((v) => v !== value)
                        : [...place.equipment, value],
                    })
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Icon name={EQUIPMENT_ICON[value]} size={22} className="shrink-0" />
                    <span className="equipment-name">{value}</span>
                  </span>
                </Choice>
              ))}
            </div>
          )}
          <p className="equipment-status mt-3 text-[13px] text-muted">
            {!place.equipment.length
              ? 'Nothing selected? We’ll use bodyweight.'
              : `${place.equipment.length} selected`}
          </p>
          <ExtraEquipment
            label="More equipment"
            options={MORE_HOME_EQUIPMENT}
            selected={place.equipment}
            onChange={(equipment) => onChange({ equipment })}
          />
        </Field>
      )}
      {place.type === 'gym' && ['all', 'equipment'].includes(section) && (
        <ExtraEquipment
          label="Also at this gym"
          hint="A full gym is assumed. Add anything more specialised."
          options={GYM_EXTRAS}
          selected={place.equipment}
          onChange={(equipment) => onChange({ equipment })}
        />
      )}
      {showDumbbells && ['all', 'loads'].includes(section) && (
        <SizeField
          kit="dumbbells"
          label="Which dumbbells can you use?"
          each=" · weight per hand"
          presets={DUMBBELL_SIZES[unit]}
          sizes={place.dumbbells}
          bare={compact && section === 'loads'}
          placeName={place.name}
          unit={unit}
          onChange={(dumbbells) => onChange({ dumbbells })}
          onPending={setPendingDumbbells}
        />
      )}
      {showKettlebells && ['all', 'kettlebells'].includes(section) && (
        <SizeField
          kit="kettlebells"
          label="Which kettlebells can you use?"
          presets={KETTLEBELL_SIZES[unit]}
          sizes={place.kettlebells}
          bare={compact && section === 'kettlebells'}
          placeName={place.name}
          unit={unit}
          onChange={(kettlebells) => onChange({ kettlebells })}
          onPending={setPendingKettlebells}
        />
      )}
      {showBarbell && ['all', 'barbell'].includes(section) && (
        <Field label="Heaviest your barbell can go" hint="The bar plus every plate you own.">
          <div className="grid grid-cols-3 gap-2" role="group" aria-label={`Heaviest barbell in ${unit}`}>
            {[...new Set([...BARBELL_MAX[unit], ...(place.barbellMax ? [Math.round(place.barbellMax * 10) / 10] : [])])]
              .sort((a, b) => a - b)
              .map((size) => (
                <Choice
                  key={size}
                  value={size}
                  selected={Boolean(place.barbellMax) && Math.abs(place.barbellMax - size) < 0.06}
                  onClick={() => onChange({ barbellMax: size })}
                >
                  <span className="font-semibold">{size}</span>
                  <span className="ml-1 text-[12px]">{unit}</span>
                </Choice>
              ))}
          </div>
          <div className="mt-2">
            <Choice value="any" selected={!place.barbellMax} onClick={() => onChange({ barbellMax: null })}>
              More than I’ll need
            </Choice>
          </div>
        </Field>
      )}
      {place.type !== 'gym' && ['all', 'equipment'].includes(section) && (
        <div className="mt-5 flex min-h-12 items-center justify-between gap-4">
          <button
            type="button"
            className="quiet-help-trigger"
            aria-label="About quiet workouts"
            aria-haspopup="dialog"
            onClick={() => setQuietHelp(true)}
          >
            <span>Keep it quiet</span>
            <Icon name="info" size={18} />
          </button>
          <Toggle checked={place.quiet} onChange={(quiet) => onChange({ quiet })} label="Keep it quiet" />
        </div>
      )}
      <Modal
        open={quietHelp}
        title="Quiet workouts"
        onClose={() => setQuietHelp(false)}
        footer={
          <button className="btn-primary w-full" onClick={() => setQuietHelp(false)}>
            Got it
          </button>
        }
      >
        <p className="py-3 text-[16px] text-ink2">No jumping or noisy movements.</p>
      </Modal>
    </>
  )
}

// The sizes of one kind of weight: common ones to tap, or typed.
function SizeField({ kit, label, each = '', presets, sizes: owned, bare, placeName, unit, onChange, onPending }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const errorId = useId()
  const pending = Boolean(error || text.trim())
  useEffect(() => {
    onPending(pending)
    return () => onPending(false)
  }, [pending, onPending])
  const sizes = [...new Set([...presets, ...owned])].sort((a, b) => a - b)
  const addSizes = () => {
    if (!text.trim()) return
    try {
      onChange([...new Set([...owned, ...parseLoads(text)])].sort((a, b) => a - b))
      setText('')
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <Field
      hideLabel={bare}
      label={bare ? 'Available sizes' : label}
      hint={bare ? null : owned.length ? `${owned.length} ${owned.length === 1 ? 'size' : 'sizes'} saved${each}` : 'Optional. Leave empty if you’re not sure.'}
    >
      <div className="mb-3 grid grid-cols-3 gap-2" role="group" aria-label={`Available ${kit} in ${unit}`}>
        {sizes.map((size) => (
          <Choice
            key={size}
            value={size}
            selected={owned.includes(size)}
            onClick={() => onChange(owned.includes(size) ? owned.filter((v) => v !== size) : [...owned, size].sort((a, b) => a - b))}
          >
            <span className="font-semibold">{Math.round(size * 10) / 10}</span>
            <span className="ml-1 text-[12px]">{unit}</span>
          </Choice>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          aria-label={`Other ${kit} at ${placeName} in ${unit}`}
          className="input"
          inputMode="decimal"
          value={text}
          placeholder={`Other size in ${unit}`}
          onChange={(e) => {
            setText(e.target.value)
            setError('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addSizes()
            }
          }}
          aria-describedby={pending ? errorId : undefined}
          aria-invalid={Boolean(error)}
        />
        <button type="button" className="btn-secondary shrink-0 !px-4" disabled={!text.trim()} onClick={addSizes}>
          Add
        </button>
      </div>
      {pending && (
        <p id={errorId} role={error ? 'alert' : 'status'} className={`mt-2 text-[13px] ${error ? 'text-danger' : 'text-muted'}`}>
          {error || 'Tap Add to save this size. You can also paste a list.'}
        </p>
      )}
    </Field>
  )
}

// Less common equipment stays folded away until it's needed.
function ExtraEquipment({ label, hint, options, selected, onChange }) {
  const count = options.filter((o) => selected.includes(o)).length
  return (
    <details className="mt-4 border-t border-line" open={count > 0}>
      <summary className="min-h-12 cursor-pointer py-3 text-[14px] font-semibold">
        {label}
        {count > 0 ? ` · ${count}` : ''}
      </summary>
      {hint && <p className="mb-3 text-[13px] text-muted">{hint}</p>}
      <div className="grid grid-cols-2 gap-2 pb-2">
        {options.map((value) => (
          <Choice
            key={value}
            value={value}
            selected={selected.includes(value)}
            onClick={() =>
              onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value])
            }
          >
            {value}
          </Choice>
        ))}
      </div>
    </details>
  )
}
