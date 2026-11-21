import test from 'node:test'
import assert from 'node:assert/strict'
import { goalLadder } from '../src/lib/goal-ladder.js'
import { usualDays } from '../src/lib/rhythm.js'

test('the goal ladder shows weights reached, then the next step and the target', () => {
  const points = [
    { date: '2026-10-06', value: 85 },
    { date: '2026-10-13', value: 85 },
    { date: '2026-10-27', value: 95 },
    { date: '2026-11-03', value: 90 },
    { date: '2026-11-19', value: 105 },
  ]
  const { done, ahead } = goalLadder(points, 135, 'lb')
  // A dip (90 after 95) is not a step; each weight counts the first time.
  assert.deepEqual(
    done.map((p) => [p.value, p.date]),
    [
      [85, '2026-10-06'],
      [95, '2026-10-27'],
      [105, '2026-11-19'],
    ],
  )
  assert.deepEqual(ahead, [110, 125, 135])
})

test('the ladder keeps the start and the latest three steps, and stops at the target', () => {
  const points = [60, 65, 70, 75, 80, 85].map((value, i) => ({ date: `2026-10-0${i + 1}`, value }))
  const { done, ahead } = goalLadder(points, 85, 'lb')
  assert.deepEqual(
    done.map((p) => p.value),
    [60, 75, 80, 85],
  )
  assert.deepEqual(ahead, [], 'target reached: nothing ahead')
  assert.deepEqual(goalLadder([{ date: '2026-10-01', value: 40 }], 45, 'kg').ahead, [42.5, 45])
  // An odd best still steps up to a round number, never past the target.
  assert.deepEqual(goalLadder([{ date: '2026-10-01', value: 103 }], 107, 'lb').ahead, [105, 107])
  // Nothing logged yet: only the target, no invented steps.
  assert.deepEqual(goalLadder([], 100, 'lb'), { done: [], ahead: [100] })
})

test('usual days need a clear pattern before they are named', () => {
  // Tuesdays and Thursdays (Nov 2026).
  assert.deepEqual(usualDays(['2026-11-03', '2026-11-05', '2026-11-10', '2026-11-12', '2026-11-17']), [
    'Tuesday',
    'Thursday',
  ])
  // Two sessions on one day count as one training day.
  assert.deepEqual(
    usualDays([
      '2026-11-03',
      '2026-11-03',
      '2026-11-10',
      '2026-11-10',
      '2026-11-17',
      '2026-11-17',
      '2026-11-05',
      '2026-11-06',
      '2026-11-07',
      '2026-11-08',
    ]),
    [],
  )
  // Too few sessions, or spread across the week: nothing to say.
  assert.deepEqual(usualDays(['2026-11-03', '2026-11-10', '2026-11-17']), [])
  assert.deepEqual(
    usualDays([
      '2026-11-02',
      '2026-11-04',
      '2026-11-06',
      '2026-11-08',
      '2026-11-10',
      '2026-11-12',
      '2026-11-14',
    ]),
    [],
  )
})
