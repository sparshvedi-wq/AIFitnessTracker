import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaultState } from '../src/lib/storage.js'
import { LOOK_COLORS, answersLook, lookOf, voiceOf } from '../src/lib/look.js'
import { answersCards, cardChoices, homeCards } from '../src/lib/home-cards.js'
import { areaRecovery } from '../src/lib/recovery-view.js'
import { describeBest } from '../src/lib/workout.js'

const adult = { onboardingAgeConfirmed: true, ageGroup: '18+' }
const stateWith = (training, display = {}) => {
  const state = defaultState()
  return {
    ...state,
    settings: {
      ...state.settings,
      training: { ...state.settings.training, ...training },
      display: { ...state.settings.display, ...display },
    },
  }
}

test('the look follows age and gender, teens get the youngest colours, and it never guesses a gender', () => {
  assert.deepEqual(answersLook({ ...adult, gender: 'Woman', ageBand: 30 }), { color: 'plum', letters: 'fine', tone: 'soft', energy: 'steady', play: 'off' })
  assert.equal(answersLook({ ...adult, gender: 'Man', ageBand: 18 }).color, 'cobalt')
  for (const gender of ['Non-binary', 'Prefer not to say', ''])
    assert.equal(answersLook({ ...adult, gender, ageBand: 30 }).color, 'tally')
  const teen = { onboardingAgeConfirmed: true, ageGroup: '13-17' }
  assert.deepEqual(answersLook({ ...teen, gender: 'Man', ageBand: 45 }), { color: 'cobalt', letters: 'bold', tone: 'sharp', energy: 'steady', play: 'off' })
  assert.deepEqual(answersLook({ ...teen, gender: 'Woman', exactAge: 15 }), { color: 'violet', letters: 'bold', tone: 'soft', energy: 'steady', play: 'on' })
  assert.equal(answersLook({ ...teen, gender: 'Prefer not to say' }).color, 'tally')
  assert.equal(answersLook({ onboardingAgeConfirmed: true, ageGroup: 'under-13', gender: 'Woman' }).color, 'tally')
  assert.equal(answersLook({ ageGroup: '13-17', gender: 'Woman' }).color, 'tally')
})

test('their own look wins, and a broken saved one is ignored', () => {
  const training = { ...adult, gender: 'Man', ageBand: 30 }
  const pick = ({ color, letters }) => ({ color, letters })
  assert.deepEqual(pick(lookOf({ training, display: { color: 'rust', letters: 'clear' } })), { color: 'rust', letters: 'clear' })
  for (const display of [null, 'x', { color: 'nope', letters: {} }, { color: ['rust'] }])
    assert.deepEqual(pick(lookOf({ training, display })), { color: 'steel', letters: 'fine' })
})

test('every color has a light and a dark version', () => {
  const css = readFileSync(new URL('../src/look.css', import.meta.url), 'utf8')
  for (const [id] of LOOK_COLORS) {
    assert.ok(css.includes(`:root[data-look='${id}']`), id)
    assert.ok(css.includes(`.dark[data-look='${id}']`), id)
  }
})

test('Home cards follow the answers until someone picks their own', () => {
  const state = stateWith({ ...adult, goal: 'Build muscle', onboardingReason: 'time' })
  assert.deepEqual(answersCards(state), ['muscles', 'quick'])
  const own = stateWith({ ...adult, goal: 'Build muscle' }, { cards: ['place', 'lift', 'lift'] })
  assert.deepEqual(homeCards(own), ['place', 'lift'])
  assert.deepEqual(homeCards(stateWith(adult, { cards: [] })), [])
  for (const cards of ['weight', ['nope'], { 0: 'lift' }])
    assert.deepEqual(homeCards(stateWith(adult, { cards })), answersCards(stateWith(adult)))
})

test('body weight never reaches Home for anyone under 18, even if saved', () => {
  for (const ageGroup of ['under-13', '13-17']) {
    const state = stateWith({ onboardingAgeConfirmed: true, ageGroup }, { cards: ['weight', 'workouts'] })
    assert.deepEqual(homeCards(state), ['workouts'])
    assert.ok(!cardChoices(state).some(([id]) => id === 'weight'))
  }
})

test('muscles group into areas, each as rested as its most tired muscle', () => {
  const today = '2026-11-10'
  const now = new Date(`${today}T18:00:00`).getTime()
  const squat = {
    id: 'legs',
    date: today,
    unit: 'lb',
    startedAt: now - 3600000,
    endedAt: now - 600000,
    exercises: [
      {
        exId: 'back-squat',
        type: 'reps',
        weighted: true,
        sets: Array.from({ length: 4 }, () => ({ weight: 150, reps: 8, feel: 'hard', status: 'done' })),
      },
    ],
  }
  const rows = areaRecovery({ ...stateWith(adult), workouts: [squat] }, today, now)
  const labels = rows.map((r) => r.label)
  assert.equal(new Set(labels).size, labels.length)
  assert.ok(labels.includes('Legs'))
  assert.ok(rows[0].values[0] < 100)
})

test('a lift is summed up by its best set, not its warm-ups', () => {
  const lift = (exId, sets, extra = {}) => ({ exId, type: 'reps', weighted: true, sets, ...extra })
  assert.equal(
    describeBest(
      lift('bench-press', [
        { kind: 'warmup', weight: 200, reps: 1 },
        { weight: 100, reps: 8 },
        { weight: 105, reps: 6 },
        { weight: 105, reps: 7 },
      ]),
      'lb',
    ),
    '105 lb × 7',
  )
  assert.equal(describeBest({ exId: 'plank', type: 'time', sets: [{ sec: 30 }, { sec: 45 }] }, 'lb'), '45 sec')
  assert.equal(describeBest(lift('push-up', [{ reps: 12 }], { weighted: false }), 'lb'), '12 reps')
  assert.equal(describeBest(lift('bench-press', []), 'lb'), '')
})

test('the lettering voice follows gender, sport, experience and taste for variety', () => {
  assert.equal(voiceOf({ gender: 'Woman' }).tone, 'soft')
  assert.equal(voiceOf({ gender: 'Man' }).tone, 'sharp')
  assert.equal(voiceOf({ gender: 'Prefer not to say' }).tone, 'even')
  assert.equal(voiceOf({ sports: ['soccer'], sportPriority: 'sport', experience: 'Experienced' }).energy, 'athletic')
  assert.equal(voiceOf({ sports: ['soccer'], sportPriority: 'balanced', experience: 'Experienced' }).energy, 'strong')
  assert.equal(voiceOf({ goal: 'Build muscle', experience: 'Some experience' }).energy, 'strong')
  assert.equal(voiceOf({ experience: 'Starting out' }).energy, 'easy')
  assert.equal(voiceOf({ variety: 'more' }).play, 'on')
  // Lettering they picked in Your look is shown exactly as picked.
  const settings = { training: { ...adult, gender: 'Man', experience: 'Experienced', ageBand: 30 }, display: { letters: 'clear' } }
  assert.deepEqual(lookOf(settings), { color: 'steel', letters: 'clear', tone: 'even', energy: 'steady', play: 'off' })
  assert.equal(lookOf({ ...settings, display: {} }).energy, 'strong')
})
