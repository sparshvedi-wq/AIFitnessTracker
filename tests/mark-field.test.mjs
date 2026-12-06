// The film before the paywall: the same marks in every scene, always on the
// stage, with exactly as many showing as the words say.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as field from '../src/lib/mark-field.js'
import { filmCopy, weekDays } from '../src/lib/onboarding-ink.js'
import { TRIAL_INTRO_STEPS } from '../src/lib/onboarding.js'

const boxes = [
  { x: 24, y: 70, w: 327, h: 330 },
  { x: 24, y: 70, w: 382, h: 560 },
]
const showing = (marks) => marks.filter((m) => m.o > 0.5).length

test('every scene keeps every mark, on the stage, at any pace', () => {
  for (const box of boxes)
    for (let pace = 1; pace <= 7; pace++) {
      const ctx = { count: field.marksFor(pace), total: pace * 52, pace, days: weekDays(pace), box }
      const art = { strokes: [{ x: 4, top: 0, bottom: 40 }, { x: 10, top: 8, bottom: 11 }], dx: 5, width: 100, height: 60 }
      for (const scene of field.SCENES) {
        const marks = field[scene]({ ...ctx, art })
        assert.equal(marks.length, ctx.count, `${scene} at ${pace}`)
        for (const m of marks) {
          const top = [m.x + Math.sin(m.a) * m.l, m.y - Math.cos(m.a) * m.l]
          for (const [x, y] of [[m.x, m.y], top]) {
            assert.ok(Number.isFinite(x) && Number.isFinite(y), scene)
            assert.ok(x > box.x - 4 && x < box.x + box.w + 4, `${scene} at ${pace}: x ${x}`)
            assert.ok(y > box.y - 4 && y < box.y + box.h + 4, `${scene} at ${pace}: y ${y}`)
          }
        }
      }
      assert.equal(showing(field.one(ctx)), 1)
      assert.equal(showing(field.week(ctx)), pace)
      assert.equal(showing(field.weeks(ctx)), pace * 5)
      assert.ok(showing(field.weeks({ ...ctx, fading: true })) < pace * 5)
      assert.equal(showing(field.year(ctx)), pace * 52)
      assert.equal(showing(field.seven(ctx)), 7)
    }
})

test('a name is drawn with no more marks than there are, as finely as they allow', () => {
  const bar = (x, y) => y > 10 && y < 90 && x % 40 < 20
  for (const count of [150, 364]) {
    const { strokes, dx } = field.hatchToFit(bar, 320, 100, count)
    assert.ok(strokes.length <= count && strokes.length > 20, String(strokes.length))
    assert.ok(dx >= 2)
  }
  const marks = [{ x: 5 }, { x: 1 }, { x: 3 }]
  const targets = [{ x: 30 }, { x: 10 }, { x: 20 }]
  assert.deepEqual(field.matchByX(marks, targets).map((t) => t.x), [30, 10, 20])
})

test('the film says what the person chose, and every screen has a way on', () => {
  const p = { goal: 'Get stronger', trainingTime: 'evening', firstSession: 'now' }
  for (const step of [...TRIAL_INTRO_STEPS, 'paywall-reminder'])
    for (const goalMode of ['target', 'flexible']) {
      const copy = filmCopy(step, p, { goalMode, weeklyGoal: 3 })
      assert.ok(copy.title && copy.cta, step)
    }
  assert.equal(filmCopy('trial-week', p, { goalMode: 'target', weeklyGoal: 3 }).line, 'Three evenings. All planned.')
  assert.equal(filmCopy('trial-week', p, { goalMode: 'flexible', weeklyGoal: 3 }).line, 'Whenever you’re free. All planned.')
  assert.equal(filmCopy('trial-year', p, { goalMode: 'target', weeklyGoal: 4 }).count, 208)
})
