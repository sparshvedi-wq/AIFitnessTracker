// Small sheets for one thing at a time: a name, a weight, a target.
import { useState } from 'react'
import Icon from '../Icon.jsx'
import Modal from '../Modal.jsx'
import { Segmented } from '../Ink.jsx'
import { EXERCISES } from '../../lib/exercises.js'
import { fmtNum, isAssisted } from '../../lib/workout.js'
import { shortLabel } from '../../lib/date.js'
import { bodyWeightLimits, readBodyWeight } from '../../lib/starting-profile.js'
import { readDecimal } from '../../lib/decimal.js'

export function LadderSheet({ onClose, onChange, name, target, unit, ladder }) {
  const { done, ahead } = ladder
  const rows = [
    ...[...ahead].reverse().map((value, i, list) => ({
      value,
      state: value === target ? 'target' : i === list.length - 1 ? 'next' : 'ahead',
    })),
    ...[...done].reverse().map((p, i, list) => ({
      value: p.value,
      date: p.date,
      state: i === 0 ? 'now' : i === list.length - 1 ? 'start' : 'done',
    })),
  ]
  const note = (r) =>
    r.state === 'target'
      ? 'Target'
      : r.state === 'next'
        ? 'Next'
        : r.state === 'now'
          ? `Now · ${shortLabel(r.date)}`
          : r.state === 'start'
            ? `Start · ${shortLabel(r.date)}`
            : r.date
              ? shortLabel(r.date)
              : ''
  return (
    <Modal
      open
      onClose={onClose}
      title={name}
      subtitle={`To ${fmtNum(target)} ${unit}`}
      footer={
        <button className="btn-secondary h-[50px] w-full" onClick={onChange}>
          Change target
        </button>
      }
    >
      <ol className="ladder" aria-label="Steps to your target, highest first">
        {rows.map((r) => (
          <li key={`${r.state}-${r.value}-${r.date || ''}`} className={`ladder-step is-${r.state}`}>
            <span className="ladder-node" aria-hidden="true">
              {['now', 'done', 'start'].includes(r.state) && (
                <Icon name="check" size={13} strokeWidth={3.2} />
              )}
            </span>
            <span className="num ladder-value">
              {fmtNum(r.value)} {unit}
            </span>
            <span className="ladder-note">{note(r)}</span>
          </li>
        ))}
      </ol>
      {ahead.length > 0 && (
        <p className="mt-4 text-[15px] text-ink2">Each step comes when your sets feel easy.</p>
      )}
    </Modal>
  )
}

function SheetForm({ onClose, title, subtitle, children, onSave, canSave = true }) {
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      footer={
        <button
          onClick={() => {
            onSave()
            onClose()
          }}
          disabled={!canSave}
          className="btn-primary h-[50px] w-full"
        >
          Save
        </button>
      }
    >
      {children}
    </Modal>
  )
}

export function NameSheet({ onClose, name, onSave }) {
  const [v, setV] = useState(name || '')
  return (
    <SheetForm
      onClose={onClose}
      title="Your name"

      onSave={() => onSave(v.trim())}
    >
      <input
        autoFocus
        aria-label="Your name"
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder="Name"
        className="input mt-2"
        maxLength={60}
      />
    </SheetForm>
  )
}

export function WeightSheet({ onClose, unit, today, last, onSave }) {
  const [v, setV] = useState('')
  const [date, setDate] = useState(today)
  const [left, setLeft] = useState(false)
  // A text field keeps a decimal comma ("70,5"); a number field drops it.
  const n = readBodyWeight(v, unit)
  const limits = bodyWeightLimits(unit)
  const typed = Number(v.trim().replace(',', '.'))
  // Say what fits once more typing can't fix it, or the field is left.
  const showLimits = v.trim() !== '' && n == null && (left || !Number.isFinite(typed) || typed > limits.max)
  const valid = n != null && date && date <= today
  return (
    <SheetForm
      onClose={onClose}
      title="Your weight"
      canSave={valid}
      onSave={() => onSave(date, Math.round(n * 10) / 10)}
    >
      <div className="mt-2 flex items-baseline justify-center gap-2 rounded-tuck bg-surface2 py-6">
        <input
          autoFocus
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={v}
          onChange={(e) => setV(e.target.value)}
          onBlur={() => setLeft(true)}
          placeholder={last ? fmtNum(last) : '0'}
          className="num w-40 bg-transparent text-center text-[56px] text-ink placeholder:text-faint focus:outline-none"
          aria-label={`Weight in ${unit}`}
          aria-invalid={showLimits || undefined}
          aria-describedby={showLimits ? 'weight-limits' : undefined}
        />
        <span className="text-[16px] text-muted">{unit}</span>
      </div>
      {showLimits && (
        <p id="weight-limits" role="status" className="mt-2 text-center text-[14px] text-muted">
          Enter a weight from {limits.min}–{fmtNum(limits.max)} {unit}.
        </p>
      )}
      <label className="field-label mt-4" htmlFor="weight-date">
        Date
      </label>
      <input
        id="weight-date"
        type="date"
        className="input"
        value={date}
        max={today}
        onChange={(e) => setDate(e.target.value)}
      />
    </SheetForm>
  )
}

export function LiftSheet({ onClose, goal, unit, onSave }) {
  const [exId, setExId] = useState(goal.exId)
  const [target, setTarget] = useState(
    goal.target || isAssisted(goal.exId) ? String(Math.round(goal.target * 10) / 10) : '',
  )
  const assistance = isAssisted(exId)
  const value = readDecimal(target)
  const lifts = EXERCISES.filter((e) => e.weighted && e.type !== 'time')
  return (
    <SheetForm
      onClose={onClose}
      title="Your goal"

      canSave={target.trim() !== '' && Number.isFinite(value) && (assistance ? value >= 0 : value > 0)}
      onSave={() => onSave({ exId, target: value })}
    >
      <label className="field-label mt-2" htmlFor="lift-target">
        Target ({unit}
        {assistance ? ' assistance' : ''})
      </label>
      <input
        id="lift-target"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        className="input num text-[20px]"
      />
      <p className="field-label mt-5">Lift</p>
      <div
        className="max-h-[38vh] overflow-y-auto rounded-2xl bg-surface2 px-3"
        role="radiogroup"
        aria-label="Lift"
      >
        {lifts.map((l) => (
          <button
            key={l.id}
            role="radio"
            aria-checked={exId === l.id}
            onClick={() => setExId(l.id)}
            className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-line text-left text-[15px] last:border-0"
          >
            {l.name}
            {exId === l.id && <Icon name="check" size={17} className="text-accent" />}
          </button>
        ))}
      </div>
      {(goal.target > 0 || isAssisted(goal.exId)) && (
        <button
          className="btn-ghost mt-3 w-full"
          onClick={() => {
            onSave(null)
            onClose()
          }}
        >
          Remove strength goal
        </button>
      )}
    </SheetForm>
  )
}

export function WeeklySheet({ onClose, goal, mode, onSave }) {
  const [goalMode, setGoalMode] = useState(mode)
  const [n, setN] = useState(goal)
  return (
    <SheetForm
      onClose={onClose}
      title="Days a week"

      onSave={() => onSave({ weeklyGoal: n, goalMode })}
    >
      <Segmented
        className="mt-3"
        label="Days a week"
        value={goalMode}
        onChange={setGoalMode}
        options={[
          ['flexible', 'Any'],
          ['target', 'Pick a number'],
        ]}
      />
      {goalMode === 'target' && (
        <div className="mt-5">
          <p className="mb-3 text-[14px] text-muted">Days in any seven</p>
          <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label="Days in any seven">
            {[1, 2, 3, 4, 5, 6, 7].map((k) => (
              <button
                key={k}
                role="radio"
                aria-checked={n === k}
                onClick={() => setN(k)}
                className={`dot num h-12 w-full rounded-2xl text-[18px] ${n === k ? 'bg-ink text-on-paper' : 'bg-surface2 text-ink'}`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      )}
    </SheetForm>
  )
}
