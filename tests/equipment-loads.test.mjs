// A plan only ever asks for weights someone can actually load: their own
// dumbbells for dumbbell moves, their kettlebells for kettlebell moves, and no
// more on the bar than their plates allow.
import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultState, normalizeState } from '../src/lib/storage.js'
import { availableLoads, loadsAt } from '../src/lib/preferences.js'
import { updatePlace, resolvePlace } from '../src/lib/places.js'
import { buildDailyPlan } from '../src/lib/planner.js'
import { metaOf } from '../src/lib/catalog/index.js'
import { loadGrid, loadLimits } from '../src/lib/strength/loads.js'
import { snapLoad, strengthTarget } from '../src/lib/strength/index.js'
import { convertStateUnits } from '../src/lib/units.js'

const home = (patch = {}) => ({
  ...defaultState().settings.training,
  location: 'home',
  hasHomeSetup: true,
  equipment: ['Dumbbells', 'Kettlebell', 'Barbell & rack', 'Bench'],
  homeDumbbells: [10, 20],
  homeKettlebells: [35, 53],
  homeBarbellMax: 135,
  ...patch,
})
const clock = { today: '2026-12-03', now: new Date('2026-12-03T12:00:00').getTime() }

test('each exercise uses the kit it is done with', () => {
  const p = home()
  assert.deepEqual(availableLoads(p, 'home', 'db-overhead-press'), [10, 20])
  assert.deepEqual(availableLoads(p, 'home', 'kb-swing'), [35, 53])
  // Either will do for a goblet squat.
  assert.deepEqual(availableLoads(p, 'home', 'goblet-squat'), [10, 20, 35, 53])
  assert.deepEqual(availableLoads(p, 'home', 'back-squat'), [])
  assert.equal(loadLimits(loadsAt(p, 'home'), metaOf('back-squat')).max, 135)
  // Sizes left over from kit that was since removed don't count.
  const sold = home({ equipment: ['Kettlebell'] })
  assert.deepEqual(availableLoads(sold, 'home', 'goblet-squat'), [35, 53])
  // A gym keeps its full rack of kettlebells and plates.
  assert.deepEqual(availableLoads(p, 'gym', 'kb-swing'), [])
  assert.equal(loadsAt(p, 'gym').barbellMax, null)
})

test('targets never ask for a kettlebell or a barbell load that is not there', () => {
  const loads = loadsAt(home(), 'home')
  const args = { workouts: [], unit: 'lb', ...clock, goal: 'Get stronger', experience: 'Experienced', sizes: loads, sets: 3 }
  for (const exId of ['kb-swing', 'kb-deadlift', 'kb-strict-press']) {
    const target = strengthTarget({ ...args, exId })
    if (target?.weight != null) assert.ok([35, 53].includes(target.weight), `${exId}: ${target.weight}`)
  }
  const heavy = {
    id: 'w1', date: '2026-11-30', kind: 'adaptive', unit: 'lb', startedAt: clock.now - 4e8, endedAt: clock.now - 3.9e8,
    exercises: [{ exId: 'back-squat', type: 'reps', weighted: true, sets: [1, 2, 3].map(() => ({ reps: 8, weight: 225, status: 'done', kind: 'work' })) }],
  }
  const squat = strengthTarget({ ...args, workouts: [heavy], exId: 'back-squat' })
  assert.ok(squat.weight <= 135, `back-squat: ${squat.weight}`)
  assert.equal(snapLoad({ exId: 'back-squat', weight: 225, unit: 'lb', sizes: loads }), 135)
  assert.equal(snapLoad({ exId: 'kb-swing', weight: 50, unit: 'lb', sizes: loads }), 35)
  assert.equal(loadGrid({ load: 'bar', unit: 'lb', max: 135, used: [225] }).max, 135)
})

test('home plans with a kettlebell use the kettlebells listed', () => {
  const state = defaultState()
  state.settings.training = home({ equipment: ['Kettlebell'], homeDumbbells: [], homeKettlebells: [35] })
  // Trained with other kettlebells elsewhere, so the model has weights to suggest.
  state.workouts = ['2026-11-20', '2026-11-25', '2026-11-29'].map((date, i) => {
    const at = new Date(date + 'T12:00:00').getTime()
    return {
      id: 'w' + i, date, kind: 'adaptive', unit: 'lb', location: 'gym', startedAt: at, endedAt: at + 2.4e6,
      exercises: ['goblet-squat', 'kb-deadlift', 'kb-row', 'kb-floor-press', 'kb-strict-press'].map((exId) => ({
        exId, type: 'reps', weighted: true, sets: [1, 2, 3].map(() => ({ reps: 10, weight: 50, status: 'done', kind: 'work' })),
      })),
    }
  })
  let weighted = 0
  for (let seed = 0; seed < 12; seed++)
    for (const item of buildDailyPlan(state, { ...clock, seed, location: 'home' }).items)
      if (item.weight) {
        weighted++
        assert.equal(item.weight, 35, item.exId)
      }
  assert.ok(weighted > 0)
})

test('kettlebells and the barbell limit are saved, converted and kept per place', () => {
  let p = updatePlace(home(), 'home', { kettlebells: [26], barbellMax: 185 })
  assert.deepEqual(resolvePlace(p, 'home').kettlebells, [26])
  assert.equal(resolvePlace(p, 'home').barbellMax, 185)
  p = updatePlace(p, 'place-garage', { name: 'Garage', type: 'equipment', equipment: ['Kettlebell'], kettlebells: [44], barbellMax: null })
  assert.deepEqual(availableLoads(p, 'place-garage', 'kb-swing'), [44])

  const state = defaultState()
  state.settings.training = p
  const kg = convertStateUnits(normalizeState(JSON.parse(JSON.stringify(state))), 'kg').settings.training
  assert.ok(Math.abs(kg.homeKettlebells[0] - 11.793) < 0.01)
  assert.ok(Math.abs(kg.homeBarbellMax - 83.915) < 0.01)
  assert.ok(Math.abs(kg.places[0].kettlebells[0] - 19.958) < 0.01)
})
