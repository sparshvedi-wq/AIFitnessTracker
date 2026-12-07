import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  PRIORITY_AREAS,
  PRIORITY_GROUPS,
  focusFromPriorities,
  priorityLevels,
  priorityWords,
  rankPriorities,
  restWords,
} from '../src/lib/photo-priorities.js'
import { photoFocusEvidence } from '../src/lib/engine/photo-focus.js'
import { CAPSULE_REVIEW_STEPS, PHOTO_AI_STEPS, onboardingSteps } from '../src/lib/onboarding.js'
import { DEFAULT_PROFILE } from '../src/lib/planner.js'

const levels = (overrides = {}) => ({
  ...Object.fromEntries(PRIORITY_AREAS.map(([id]) => [id, 'steady'])),
  ...overrides,
})
const review = (areaPriorities, suggestedFocus = []) => ({
  status: 'ready',
  views: { front: { usable: true }, side: { usable: true }, back: { usable: true } },
  observations: [],
  suggestedFocus,
  areaPriorities,
})

test('every area the server rates is one the app can show, in the same order', () => {
  const schema = readFileSync(new URL('../server/src/photo/schema.ts', import.meta.url), 'utf8')
  const server = schema
    .match(/priorityAreas = \[([^\]]+)\]/)[1]
    .match(/'(\w+)'/g)
    .map((s) => s.slice(1, -1))
  assert.deepEqual(
    server,
    PRIORITY_AREAS.map(([id]) => id),
  )
  assert.deepEqual(PRIORITY_GROUPS.flatMap(([, ids]) => ids).sort(), [...server].sort())
})

test('the marks are the levels the review gave, and nothing is shown without them', () => {
  const r = review(levels({ shoulders: 'most', core: 'more' }))
  const l = priorityLevels(r)
  assert.equal(l.shoulders, 3)
  assert.equal(l.core, 2)
  assert.equal(l.calves, 1)
  assert.equal(priorityLevels(review(null)), null)
  assert.equal(priorityLevels(review({ ...levels(), calves: 'weak' })), null)
  assert.equal(priorityLevels(review({ shoulders: 'most' })), null)
  assert.equal(rankPriorities(null), null)
})

test('the two that stand out are the highest rated, ties settled the same way every time', () => {
  const r = review(levels({ calves: 'most', upperBack: 'most', chest: 'more' }))
  assert.deepEqual(rankPriorities(r).top, ['upperBack', 'calves'])
  // A tie goes to what the review also suggested.
  const hinted = review(levels({ chest: 'more', glutes: 'more' }), [{ area: 'glutes', reason: 'x' }])
  assert.deepEqual(rankPriorities(hinted).top, ['glutes', 'chest'])
  // Everything else is still listed, in reading order.
  const { top, rest } = rankPriorities(r)
  assert.equal(top.length + rest.length, PRIORITY_AREAS.length)
  assert.ok(!rest.some((id) => top.includes(id)))
  // Nothing rated above steady: nothing stands out.
  assert.deepEqual(rankPriorities(review(levels())).top, [])
})

test('approving the review asks the plan for the matching areas, strongest first', () => {
  const r = review(levels({ upperBack: 'most', lowerBack: 'more', biceps: 'more', quads: 'steady' }))
  assert.deepEqual(focusFromPriorities(r), ['back', 'arms'])
  assert.deepEqual(focusFromPriorities(review(levels())), [])
})

test('the plan leans in fully on "most", a little on "more", and not at all on "steady"', () => {
  const checkin = {
    id: 'c1',
    date: '2026-12-01',
    createdAt: 1,
    review: review(levels({ shoulders: 'most', core: 'more' })),
  }
  const profile = { ageGroup: '18+', focusCheckinId: 'c1', confirmedFocus: ['shoulders', 'core', 'chest'] }
  const found = photoFocusEvidence([checkin], profile, '2026-12-02')
  const by = Object.fromEntries(found.map((f) => [f.area, f]))
  assert.deepEqual(Object.keys(by).sort(), ['core', 'shoulders'])
  assert.ok(Math.abs(by.core.rankWeight / by.shoulders.rankWeight - 0.4) < 1e-9)
  // Teens never get photo focus.
  assert.deepEqual(photoFocusEvidence([checkin], { ...profile, ageGroup: '13-17' }, '2026-12-02'), [])
  // A review without levels still works the way it always did.
  const old = {
    ...checkin,
    review: {
      ...review(null, [{ area: 'chest', reason: 'x' }]),
      observations: [{ area: 'chest', observation: 'x', uncertainty: 'y', evidenceViews: ['front'] }],
    },
  }
  assert.deepEqual(
    photoFocusEvidence([old], profile, '2026-12-02').map((f) => f.area),
    ['chest'],
  )
})

test('the words fit the person and never say anything is wrong with them', () => {
  const adult = { onboardingAgeConfirmed: true, ageGroup: '18+' }
  const words = []
  for (const goal of ['Build muscle', 'Get stronger', 'Lose weight', 'General fitness'])
    for (const ageBand of ['18', '30', '45', '60'])
      for (const [id] of PRIORITY_AREAS)
        for (const rank of [0, 1]) {
          const w = priorityWords({ ...adult, goal, ageBand }, id, rank)
          assert.ok(w.line && w.sub)
          words.push(
            w.line,
            w.sub,
            restWords({ ...adult, goal, ageBand }),
            restWords({ ...adult, goal, ageBand }, 2),
          )
        }
  for (const w of words) assert.doesNotMatch(w, /weak|small|behind|lagging|flaw|fix|%/i)
  assert.match(priorityWords({ ...adult, goal: 'Lose weight', ageBand: '30' }, 'quads', 0).sub, /knees/)
  assert.doesNotMatch(
    priorityWords({ ...adult, goal: 'Lose weight', ageBand: '30' }, 'chest', 0).sub,
    /knees/,
  )
  assert.match(priorityWords({ ...adult, goal: 'General fitness', ageBand: '60' }, 'calves', 0).sub, /stairs/)
  // Two leg areas for someone 60+ still get different lines on the two slides.
  const sixty = { ...adult, goal: 'General fitness', ageBand: '60' }
  assert.notEqual(
    priorityWords(sixty, 'quads', 0).sub,
    priorityWords(sixty, 'calves', 1).sub.split('.')[0] + '.',
  )
  // The last slide only promises extra when some of the rest were rated "more".
  assert.match(restWords({ ...adult, goal: 'Build muscle', ageBand: '30' }, 3), /extra/)
  assert.doesNotMatch(restWords({ ...adult, goal: 'Build muscle', ageBand: '30' }, 0), /extra/)
})

test('only adults who sealed a capsule and said yes get the look-over, after the paywall', () => {
  const base = { ...DEFAULT_PROFILE, onboardingAgeConfirmed: true, baselineMode: 'photos' }
  const sealed = { want: true, checkinId: 'c1', photos: ['front', 'side', 'back'], sealedOn: '2026-12-07', opensOn: '2027-03-07' }
  const yes = { ...base, ageGroup: '18+', photoCapsule: { ...sealed, ai: 'yes' } }
  const steps = onboardingSteps(yes, { previewPaywall: true })
  // The capsule right after signing; the line-up of checks before the paywall, the look-over after it.
  assert.deepEqual(steps.slice(steps.indexOf('signed'), steps.indexOf('signed') + 6), ['signed', 'capsule', 'photos', 'capsule-sealed', 'capsule-ai', 'capsule-scan'])
  const at = steps.indexOf('starting-weights')
  assert.ok(steps.indexOf('paywall-plans') < at)
  assert.deepEqual(steps.slice(at + 1, at + 1 + CAPSULE_REVIEW_STEPS.length), CAPSULE_REVIEW_STEPS)
  assert.equal(steps.at(-1), 'ready-demo')
  // Kept sealed: no line-up, no look-over.
  const no = onboardingSteps({ ...yes, photoCapsule: { ...sealed, ai: 'no' } }, { previewPaywall: true })
  assert.ok(!no.includes('capsule-scan') && !no.some((s) => PHOTO_AI_STEPS.includes(s)))
  for (const p of [
    { ...base, ageGroup: '13-17' },
    { ...base, ageGroup: '18+', baselineMode: 'none' },
    { ...base, ageGroup: '18+', baselineMode: 'manual' },
    { ...base, ageGroup: '18+', completed: true, onboardingVersion: 2 },
    { ...base, ageGroup: '18+', baselinePhotoId: 'c1' },
    { ...base, ageGroup: '18+', photoCapsule: { want: true } },
  ])
    assert.ok(!onboardingSteps(p).some((s) => PHOTO_AI_STEPS.includes(s)))
})

test('every look-over step has a screen, and the permission screen says where photos go', () => {
  const ink = readFileSync(new URL('../src/components/training/InkOnboarding.jsx', import.meta.url), 'utf8')
  for (const step of ['photo-choice', ...PHOTO_AI_STEPS]) assert.ok(ink.includes(`'${step}':`), step)
  const screens = readFileSync(new URL('../src/components/training/InkPhotoAI.jsx', import.meta.url), 'utf8')
  assert.match(screens, /Sent to our AI partner/)
  assert.match(screens, /up to 30 days/)
  assert.match(screens, /I’m 18 or over, and these are my photos/)
  assert.match(screens, /Keep my plan as is/)
})
