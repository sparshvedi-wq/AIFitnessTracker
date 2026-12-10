// What's at home, then the weights of whatever can be loaded: one screen each
// for dumbbells, kettlebells and a barbell, and only for kit they own.
import { useEffect, useState } from 'react'
import { HOME_EQUIPMENT } from '../../lib/planner.js'
import { MORE_HOME_EQUIPMENT } from '../../lib/catalog/vocabulary.js'
import { BARBELL_MAX, DUMBBELL_SIZES, KETTLEBELL_SIZES, parseLoads } from '../../lib/preferences.js'
import { resolvePlace, updatePlace } from '../../lib/places.js'
import Icon from '../Icon.jsx'
import { EQUIPMENT_ICON } from './SetupVisuals.jsx'
import { CHECK, Kicker, Svg, Title } from './ink-kit.jsx'

const round = (v) => Math.round(v * 10) / 10
const same = (a, b) => Math.abs(a - b) < 0.05
const toggled = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value])

export function InkEquipment({ headingRef, profile, setP }) {
  const { equipment } = resolvePlace(profile, 'home')
  const [more, setMore] = useState(() => equipment.some((value) => MORE_HOME_EQUIPMENT.includes(value)))
  const toggle = (value) => setP((prev) => updatePlace(prev, 'home', { equipment: toggled(prev.equipment || [], value) }))
  return (
    <>
      <Kicker>Your week</Kicker>
      <Title headingRef={headingRef}>What’s at home?</Title>
      <div className="ink-kit" role="group" aria-label="Home equipment">
        {HOME_EQUIPMENT.map((value) => {
          const on = equipment.includes(value)
          return (
            <button key={value} type="button" aria-pressed={on} className={on ? 'is-on' : ''} onClick={() => toggle(value)}>
              <Icon name={EQUIPMENT_ICON[value]} size={30} strokeWidth={1.8} />
              <span>{value === 'Resistance bands' ? 'Bands' : value === 'Barbell & rack' ? 'Barbell' : value}</span>
            </button>
          )
        })}
      </div>
      {more ? (
        <div className="ink-pills ink-pills--sm" role="group" aria-label="More equipment">
          {MORE_HOME_EQUIPMENT.map((value) => {
            const on = equipment.includes(value)
            return (
              <button key={value} type="button" aria-pressed={on} className={`ink-pill ${on ? 'is-on' : ''}`} onClick={() => toggle(value)}>
                {value}
              </button>
            )
          })}
        </div>
      ) : (
        <button type="button" className="ink-link" onClick={() => setMore(true)}>
          I have something else
        </button>
      )}
      {!equipment.length && <p className="ink-hint">Nothing? That works too. Your body is enough.</p>}
    </>
  )
}

const KIT = {
  'home-loads': { field: 'dumbbells', title: 'Which dumbbells?', hint: 'The weight of one.', presets: DUMBBELL_SIZES },
  'home-kettlebells': { field: 'kettlebells', title: 'Which kettlebells?', hint: 'Tap every one you have.', presets: KETTLEBELL_SIZES },
}

export function InkWeights({ headingRef, step, profile, setP, state, setEnvironmentValid }) {
  const unit = state.settings.weightUnit === 'kg' ? 'kg' : 'lb'
  const { field, title, hint, presets } = KIT[step]
  const owned = resolvePlace(profile, 'home')[field]
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  // A typed size that hasn't been added yet would be lost on Continue.
  useEffect(() => {
    setEnvironmentValid(!text.trim())
    return () => setEnvironmentValid(true)
  }, [text, setEnvironmentValid])
  const has = (size) => owned.some((v) => same(v, size))
  const sizes = [...presets[unit], ...owned.filter((v) => !presets[unit].some((p) => same(p, v)))].sort((a, b) => a - b)
  // From the latest answers, so two quick taps both count.
  const save = (change) =>
    setP((prev) => updatePlace(prev, 'home', { [field]: change(resolvePlace(prev, 'home')[field]).sort((a, b) => a - b) }))
  const all = sizes.every(has)
  const add = () => {
    try {
      const typed = parseLoads(text).filter((v) => !has(v))
      save((list) => [...list, ...typed])
      setText('')
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <>
      <Kicker>Your week</Kicker>
      <Title headingRef={headingRef}>{title}</Title>
      <p className="ink-hint ink-hint--flush">{hint}</p>
      <div className="ink-sizes" role="group" aria-label={`${title} In ${unit}`}>
        {sizes.map((size) => (
          <button
            key={size}
            type="button"
            aria-pressed={has(size)}
            className={has(size) ? 'is-on' : ''}
            onClick={() => save((list) => (list.some((v) => same(v, size)) ? list.filter((v) => !same(v, size)) : [...list, size]))}
          >
            {round(size)}
            <small>{unit}</small>
          </button>
        ))}
      </div>
      <div className="ink-size-row">
        <button type="button" className="ink-pill" aria-pressed={all} onClick={() => save(() => (all ? [] : [...sizes]))}>
          {all && <Svg d={CHECK} size={15} width={3} />}
          All of these
        </button>
        <form
          className="ink-size-add"
          onSubmit={(e) => {
            e.preventDefault()
            if (text.trim()) add()
          }}
        >
          <input
            inputMode="decimal"
            aria-label={`Another size in ${unit}`}
            placeholder="Other"
            value={text}
            aria-invalid={Boolean(error)}
            onChange={(e) => {
              setText(e.target.value)
              setError('')
            }}
          />
          <button type="submit" disabled={!text.trim()}>
            Add
          </button>
        </form>
      </div>
      {error ? (
        <p role="alert" className="ink-hint">
          {error}
        </p>
      ) : (
        !owned.length && <p className="ink-hint">Not sure? Skip it. You can add them later.</p>
      )}
    </>
  )
}

export function InkBarbell({ headingRef, profile, setP, state }) {
  const unit = state.settings.weightUnit === 'kg' ? 'kg' : 'lb'
  const max = resolvePlace(profile, 'home').barbellMax
  const save = (barbellMax) => setP((prev) => updatePlace(prev, 'home', { barbellMax }))
  const sizes = [...BARBELL_MAX[unit], ...(max && !BARBELL_MAX[unit].some((v) => same(v, max)) ? [max] : [])].sort((a, b) => a - b)
  return (
    <>
      <Kicker>Your week</Kicker>
      <Title headingRef={headingRef}>How heavy can your barbell go?</Title>
      <p className="ink-hint ink-hint--flush">The bar plus every plate you own.</p>
      <div className="ink-sizes" role="radiogroup" aria-label={`Heaviest barbell, in ${unit}`}>
        {sizes.map((size) => (
          <button key={size} type="button" role="radio" aria-checked={Boolean(max) && same(max, size)} className={max && same(max, size) ? 'is-on' : ''} onClick={() => save(size)}>
            {round(size)}
            <small>{unit}</small>
          </button>
        ))}
        <button type="button" role="radio" aria-checked={!max} className={`is-wide ${max ? '' : 'is-on'}`} onClick={() => save(null)}>
          More than I’ll need
        </button>
      </div>
    </>
  )
}
