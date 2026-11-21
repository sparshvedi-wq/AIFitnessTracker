// The daily recommendation: recommend → train → record → selectively ask →
// update preferences → reassess. Pure: every input (state, date, time, seed)
// is explicit, so identical inputs give identical plans.
//
// Stages: context → hard eligibility → normalized scoring (with bounded
// exploration) → constrained selection → dose and progression → validation
// → explanation and decision record.
import { allMeta, metaOf } from '../catalog/index.js'
import { MUSCLE_AREA } from '../catalog/vocabulary.js'
import { findExercise } from '../exercises.js'
import { addDays } from '../date.js'
import { sportById } from '../sports.js'
import { pastActivityLoad, sportScheduleContext } from '../sport-schedule.js'
import { quietAt, resolvePlace } from '../places.js'
import { availableLoads, breakDays } from '../preferences.js'
import { movementPreferences, movementSummary } from '../movement-preferences.js'
import { trainingFocus, trainingTitle } from '../training-copy.js'
import {
  MIN_REST,
  AREA_CAPACITY,
  BALANCE_AREAS,
  ENGINE_VERSION,
  EXPERIENCE_TARGET_SCALE,
  EXPLORATION,
  ROLLOVER_MAX_IN_PLAN,
  RULES,
  SELECTION,
  TIMING,
  WEEKLY_TARGET,
} from './config.js'
import {
  EXPERIENCE_LEVEL,
  ineligibility,
  placeCapabilities,
  placeSupports,
  screenCatalog,
} from './eligibility.js'
import { exposureFrom, sessionAsRecord } from './exposure.js'
import { exerciseSignals } from './learning.js'
import { realHistory, recordOutcome, recordTime } from './ledger.js'
import { rolloverCandidates } from './rollover.js'
import { difficultyOf, familiesToLearn, mainAreas, scoreCandidate } from './scoring.js'
import { selectBeam, selectGreedy, selectionValue } from './select.js'
import { allocateSets, baseDose, withTarget } from './dose.js'
import { planSeconds } from './session-time.js'
import { headline, itemNote, reasonLines } from './explain.js'
import { PHOTO_AREAS, photoFocusEvidence } from './photo-focus.js'
import { exerciseReadiness, strengthBalance, trainsAny } from '../strength/index.js'
import { exerciseProfile } from '../strength/library.js'
import { TEST } from '../strength/config.js'
import { involvementOf } from '../strength/recovery.js'
import { paceFactor } from './pace.js'

// Main movements every plan pool should be able to cover.
const COVERAGE_PATTERNS = ['push-h', 'pull-h', 'squat', 'hinge']

export const DEFAULT_PROFILE_FIELDS = { variety: 'balanced' }
// Extra weekly sets (as a share of the usual target) for an area that is
// behind the person's own other lifts.
const WEAK_AREA_BOOST = 0.25
const STRENGTH = (w) => !['sport', 'recovery', 'pump'].includes(w.kind)

/** Everything the policy needs, derived once. Exported for tests and debugging. */
export function planningContext(state, options = {}) {
  const today = options.today
  const now = options.now ?? Date.parse(`${today}T12:00:00`)
  const p = options.profile
  const r = options.readiness
  const shortSession = Boolean(options.shortSession)
  const minutes = Math.min(
    shortSession ? 15 : 90,
    Math.max(shortSession ? 5 : 10, Number(options.minutes || p.minutes) || 30),
  )
  const place = resolvePlace(p, options.location || p.location)
  const movement = movementPreferences(p, place.id, options.movement)
  const quiet = quietAt(p, place.id)
  const schedule = sportScheduleContext(p, { today, now, minutes })
  const workouts = state.workouts || []
  const history = realHistory(workouts, today)
  const strength = history.filter(STRENGTH)
  const away = breakDays(strength, today)
  const returning = away >= 7
  const tough = [...strength].reverse().find((w) => w.date >= addDays(today, -3) && w.effort >= 4)
  // A very hard session asks for less from the muscles it worked (for a few
  // days, as they recover), not from the whole body.
  const toughMuscles = new Set()
  for (const w of strength.filter((x) => x.date >= addDays(today, -3) && x.effort >= 4))
    for (const e of w.exercises || []) {
      if (!(e.sets || []).some((s) => s.kind !== 'warmup')) continue
      for (const [m, v] of Object.entries(involvementOf(exerciseProfile(e.exId)))) if (v >= 0.5) toughMuscles.add(m)
    }
  // Heavy compound work in the last 30 hours, by main area: the recovery model
  // rates muscles ~98% ready a day after hard squats, but a second heavy day
  // in a row is rarely what anyone needs. Sets rated "easy" don't count.
  const heavyRecent = new Map()
  for (const w of strength) {
    for (const e of w.exercises || []) {
      const m = metaOf(e.exId)
      if (!m || m.role !== 'compound') continue
      const hard = (e.sets || []).filter(
        (s) => s.kind !== 'warmup' && (!s.status || s.status === 'done') && s.feel !== 'easy' && now - (s.doneAt || recordTime(w)) <= 30 * 3600000 && now >= (s.doneAt || recordTime(w)),
      ).length
      if (!hard) continue
      for (const a of mainAreas(m)) heavyRecent.set(a, (heavyRecent.get(a) || 0) + hard)
    }
  }
  const unwell = Boolean(r.unwell)
  // Stopping early because of feeling unwell makes the next day and a half lighter.
  const recentUnwell = strength.some(
    (w) => w.finishReason === 'unwell' && now - recordTime(w) <= 36 * 3600000,
  )
  const easy =
    unwell ||
    recentUnwell ||
    r.energy === 'low' ||
    r.intensity === 'easy' ||
    returning ||
    r.sportSoon ||
    // A match, competition or hard session nearby: lighter overall. A normal
    // practice only protects its own muscles (below).
    Boolean(schedule.systemic)
  const highEffort = r.intensity === 'challenging' && r.energy === 'high' && !easy
  const live = options.liveSession ? sessionAsRecord(options.liveSession, now) : null
  const exposure = exposureFrom(workouts, { now, today }, live ? [live] : [])
  const signals = exerciseSignals(state, { now, today, place: place.id })
  const rollover = rolloverCandidates(workouts, { now, today, place: place.id }).active
  // Reported pain or soreness on unfinished work in the last two days keeps those areas out.
  const flagged = history
    .filter((w) => w.date >= addDays(today, -2))
    .flatMap((w) =>
      recordOutcome(w).exercises.filter(
        (o) => ['discomfort', 'soreness'].includes(o.reason) && o.status !== 'complete',
      ),
    )
  const flaggedAreas = new Set(flagged.flatMap((o) => metaOf(o.exId)?.areas || []))
  const blockedAreas = new Set([...(r.pain || []), ...(r.sore || []), ...flaggedAreas])
  const manualFocus =
    p.baselineMode === 'manual' && Array.isArray(p.manualBaseline?.focusAreas)
      ? p.manualBaseline.focusAreas.filter((a) => Array.isArray(PHOTO_AREAS[a]) && PHOTO_AREAS[a].length)
      : []
  // A manual starting profile uses its own chosen areas; an older photo
  // priority does not keep applying (or get labelled as a chosen focus).
  const photoEvidence =
    !easy && !state.settings?.display?.metricLight && p.baselineMode !== 'manual'
      ? photoFocusEvidence(state.checkins, p, today).filter(
          (f) => !PHOTO_AREAS[f.area].some((a) => blockedAreas.has(a)),
        )
      : []
  const focus = !state.settings?.display?.metricLight
    ? [...new Set([...manualFocus, ...photoEvidence.map((f) => f.area)])]
    : []
  const focusStrength = {},
    focusTargetBoost = {}
  if (!state.settings?.display?.metricLight) {
    for (const f of photoEvidence)
      for (const area of PHOTO_AREAS[f.area]) {
        focusStrength[area] = f.rankWeight
        focusTargetBoost[area] = f.targetBoost
      }
    for (const f of manualFocus)
      for (const area of PHOTO_AREAS[f]) {
        focusStrength[area] = 1
        focusTargetBoost[area] = 0.3
      }
  }
  // Areas that are behind this person's own other lifts (strength/index.js
  // strengthBalance) get a little more weekly work until they catch up.
  const balance = easy
    ? null
    : strengthBalance({
        workouts,
        learning: state.learning,
        metrics: state.metrics,
        customExercises: state.customExercises,
        unit: state.settings?.weightUnit || 'lb',
        today,
        now,
        experience: p.experience || 'Starting out',
      })
  const weakAreas = (balance?.behind || []).filter((a) => !blockedAreas.has(a))
  for (const area of weakAreas) focusTargetBoost[area] = Math.max(focusTargetBoost[area] || 0, WEAK_AREA_BOOST)
  const sportAreas = new Set((p.sports || []).flatMap((id) => sportById(id).muscles))
  const preparationAreas = new Set(schedule.preparation ? sportById(schedule.preparation.sport).muscles : [])
  const goal = p.goal || 'General fitness'
  const experience = p.experience || 'Starting out'
  const target = (WEEKLY_TARGET[goal] || 6) * (EXPERIENCE_TARGET_SCALE[experience] || 0.6)
  const focusAreas = new Set(Object.keys(focusStrength))
  const needs = {}
  for (const area of BALANCE_AREAS) {
    const scale = ['Core', 'Biceps', 'Triceps'].includes(area) ? 0.6 : 1
    const goalTarget = target * scale * (1 + (focusTargetBoost[area] || 0))
    needs[area] = Math.max(0, Math.min(1, (goalTarget - (exposure.area[area]?.week || 0)) / goalTarget))
  }
  // Muscles to go easier on today, exercise by exercise: those a very hard
  // session worked, and those a nearby practice or activity uses.
  const protectedMuscles = Object.keys(MUSCLE_AREA).filter((m) => (schedule.muscles || []).includes(MUSCLE_AREA[m]))
  const lighterMuscles = new Set([...toughMuscles, ...protectedMuscles])
  const activities = pastActivityLoad(p, { today, now })
  // How this person's sessions actually run compared with the estimate.
  const pace = options.pace ?? paceFactor(workouts, { today })
  const caps = placeCapabilities(place)
  const variety = p.variety || 'balanced'
  const replacements = p.replacements || {}
  // The default seed depends on the day and history, not the place, so the
  // same equipment gives the same plan wherever it is saved.
  const seed = options.seed ?? `${today}|${history.length}`
  return {
    state,
    today,
    now,
    dayStart: Date.parse(`${today}T00:00:00`),
    p,
    r,
    goal,
    experience,
    level: EXPERIENCE_LEVEL[experience] ?? 0,
    minutes,
    shortSession,
    place,
    placeType: place.type,
    movement,
    quiet,
    schedule,
    workouts,
    history,
    strength,
    awayDays: away,
    returning,
    tough,
    toughMuscles,
    heavyRecent,
    lighterMuscles,
    activities,
    pace,
    unwell,
    recentUnwell,
    easy,
    highEffort,
    exposure,
    signals,
    rollover,
    flaggedAreas,
    blockedAreas,
    manualFocus,
    focus,
    focusAreas,
    focusStrength,
    focusTargetBoost,
    photoEvidence,
    weakAreas,
    focusSource: focus.length ? (manualFocus.length ? 'manual' : 'photo') : null,
    sportAreas,
    sportPriority: p.sportPriority || 'balanced',
    preparationAreas,
    protectedAreas: new Set(schedule.muscles || []),
    needs,
    capacity: AREA_CAPACITY[experience] || 5,
    caps,
    supports: placeSupports(place, movement),
    dumbbellSizes: availableLoads(p, place.id),
    unit: state.settings?.weightUnit || 'lb',
    variety,
    preferredReplacements: new Set(Object.values(replacements)),
    seed,
    strategy: options.strategy || EXPLORATION.defaultStrategy,
    selection: options.selection || 'beam',
    exploration: options.exploration || 'on',
    easeIn: shortSession ? TIMING.easeInSec.short : TIMING.easeInSec.normal,
    // Plans are fitted with the standard estimate; someone who takes longer
    // (longer rests, slower setup) gets a little less planned, and vice versa.
    budget: (minutes * 60) / pace,
    replacements,
  }
}

export function eligibilityContext(ctx, kind) {
  // A remembered swap replaces the original when the replacement is usable here.
  const base = {
    kind,
    caps: ctx.caps,
    supports: ctx.supports,
    movement: ctx.movement,
    quiet: ctx.quiet,
    level: ctx.level,
    excluded: new Set(ctx.p.excludedExercises || []),
    blockedAreas: ctx.blockedAreas,
    signals: ctx.signals,
    replaced: new Set(),
  }
  for (const [from, to] of Object.entries(ctx.replacements)) {
    if (!ineligibility(metaOf(to), base)) base.replaced.add(from)
  }
  return base
}

function siblingDiscomfort(ctx) {
  const out = new Map()
  for (const [id, s] of ctx.signals) {
    if (!s.comfort.reports) continue
    const meta = metaOf(id)
    if (meta) out.set(`${meta.family}|${meta.position}`, id)
  }
  return out
}

function regionGroup(items) {
  const counts = {}
  for (const it of items) {
    const meta = metaOf(it.exId)
    if (!meta?.region) continue
    counts[meta.region] = (counts[meta.region] || 0) + 1
  }
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
  // A session is only named after a region that makes up at least half of it:
  // a full-body day with two leg moves out of five was not "leg work".
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  return top && top[1] * 2 >= total && ['push', 'pull', 'lower', 'arms', 'core'].includes(top[0]) ? top[0] : null
}

function recentGroupFact(ctx) {
  // The most recent strength session in the last ~36 hours, and its main region.
  const recent = [...ctx.strength]
    .reverse()
    .find((w) => ctx.now - recordTime(w) <= 36 * 3600000)
  if (!recent) return {}
  const items = (recent.exercises || []).filter((e) => (e.sets || []).some((s) => s.kind !== 'warmup'))
  const group = regionGroup(items)
  if (!group) return {}
  const when =
    recent.date === ctx.today
      ? 'earlier today'
      : recent.date === addDays(ctx.today, -1)
        ? 'yesterday'
        : 'recently'
  return { recentGroup: group, recentWhen: when }
}

/**
 * Plans a strength session (or the lighter / movement alternatives).
 * @returns plan object compatible with buildSession, plus `decision`.
 */
export function recommendStrength(state, options) {
  const ctx = planningContext(state, options)
  const movementMode = ctx.unwell || options.mode === 'movement'
  const kind = ctx.movement?.position === 'seated' ? 'seated' : 'strength'
  const screen = movementMode ? { eligible: [], excluded: {} } : screenCatalog(eligibilityContext(ctx, kind))
  // Coverage: when a main movement has nothing at this experience level (for
  // example rows with dumbbells but no bench, for someone starting out), allow
  // the gentlest exercises one level up for that movement only.
  ctx.stepUp = new Set()
  if (!movementMode && ctx.level < 2) {
    const present = new Set(screen.eligible.map((m) => m.pattern))
    const missing = COVERAGE_PATTERNS.filter((pattern) => !present.has(pattern))
    if (missing.length) {
      const stepCtx = { ...eligibilityContext(ctx, kind), level: ctx.level + 1 }
      for (const pattern of missing) {
        const options = allMeta().filter((m) => m.pattern === pattern && m.level === ctx.level + 1 && !ineligibility(m, stepCtx))
        // Prefer dumbbells, machines and bodyweight over a barbell when stepping up.
        const gentle = options.filter((m) => m.equipmentClass !== 'barbell')
        for (const m of gentle.length ? gentle : options) {
          screen.eligible.push(m)
          ctx.stepUp.add(m.id)
        }
      }
    }
  }
  ctx.siblingDiscomfort = siblingDiscomfort(ctx)
  ctx.familiesToLearn = familiesToLearn(screen.eligible, ctx.signals)
  // A family counts as familiar only if a familiar member can be done here;
  // trying a variant because the usual one isn't available is not exploration.
  ctx.familiarFamilies = new Set(
    screen.eligible
      .filter((m) => (ctx.signals.get(m.id)?.completions || 0) >= EXPLORATION.exploratoryBelow)
      .map((m) => m.family),
  )
  ctx.trends = new Map()
  // How recovered each candidate's muscles are, from the shared fatigue model.
  ctx.readiness = new Map()
  const strengthArgs = {
    workouts: ctx.workouts,
    learning: state.learning,
    metrics: state.metrics,
    unit: ctx.unit,
    today: ctx.today,
    now: ctx.now,
    experience: ctx.experience,
    customExercises: state.customExercises,
    place: ctx.place.id,
    activities: ctx.activities,
  }
  for (const meta of screen.eligible) ctx.readiness.set(meta.id, exerciseReadiness(strengthArgs, meta.id))
  const exploreBudget =
    ctx.easy || ctx.returning || ctx.shortSession ? 0 : (EXPLORATION.maxPerSession[ctx.variety] ?? 1)
  ctx.maxExplore = ctx.exploration === 'off' ? 0 : exploreBudget
  const itemCap = ctx.shortSession
    ? SELECTION.maxItems.short
    : ctx.minutes >= 75
      ? SELECTION.maxItems.from75
      : ctx.minutes >= 60
        ? SELECTION.maxItems.from60
        : SELECTION.maxItems.normal
  // About six minutes per exercise: a 20-minute session holds three, not two.
  ctx.maxItems = Math.min(itemCap, Math.max(2, Math.floor(ctx.minutes / 6)))
  // On a low-energy day, keep the highest-ranked work and leave room to recover.
  if (ctx.r.energy === 'low') ctx.maxItems = Math.max(2, Math.ceil(ctx.maxItems * 0.65))
  ctx.minItems = Math.min(2, ctx.maxItems)
  ctx.setCap = ctx.shortSession || ctx.easy || ctx.experience === 'Starting out' ? 2 : ctx.highEffort ? 4 : 3
  // In a long session, time still unused at the usual cap may buy one more
  // set per exercise, so a longer session is actually longer. Never on short
  // or lighter days, and not in someone's first few sessions while starting out.
  const settlingIn = ctx.experience === 'Starting out' && ctx.strength.length < 3
  const stretchFrom = SELECTION.stretchFromMinutes[ctx.experience] ?? SELECTION.stretchFromMinutes.default
  ctx.stretchCap =
    ctx.shortSession || ctx.easy || settlingIn || ctx.minutes < stretchFrom
      ? ctx.setCap
      : Math.min(ctx.setCap + 1, ctx.experience === 'Starting out' ? 3 : 5)
  // Only the strongest unfinished candidates influence one plan.
  ctx.rollover = [...ctx.rollover].sort((a, b) => b.priority - a.priority).slice(0, ROLLOVER_MAX_IN_PLAN)

  const candidateFor = (meta) => {
    const def = findExercise(meta.id)
    const scored = scoreCandidate(meta, ctx)
    const { item, progression, trend } = withTarget(baseDose(meta, def, ctx), meta, def, ctx)
    ctx.trends.set(meta.id, trend)
    return { meta, def, item, progression, ...scored, explorable: ctx.familiesToLearn.has(meta.family) }
  }
  const candidates = screen.eligible.map(candidateFor)
  // Families this person has outgrown (a familiar exercise at the top of its
  // range here): the next harder version gets a boost, and if none is open at
  // this level, the gentlest harder one a level up is allowed, marked as a step up.
  ctx.outgrownFamilies = new Map()
  for (const c of candidates) {
    const fit = ctx.strengthFit?.get(c.meta.id)
    if (!fit?.flags?.includes('outgrown') || !(ctx.signals.get(c.meta.id)?.completions > 0)) continue
    // A movement that got too easy (bodyweight reps, a timed hold), or a
    // loaded one past its reps with the heaviest weights here: a harder
    // version (two bells instead of one, one leg instead of two) makes the
    // same weights count again.
    const known = ctx.outgrownFamilies.get(c.meta.family)
    const difficulty = difficultyOf(c.meta)
    if (!known || difficulty > known.difficulty) ctx.outgrownFamilies.set(c.meta.family, { exId: c.meta.id, difficulty })
  }
  if (!movementMode && ctx.level < 2)
    for (const [family, outgrown] of ctx.outgrownFamilies) {
      if (candidates.some((c) => c.meta.family === family && difficultyOf(c.meta) > outgrown.difficulty)) continue
      const stepCtx = { ...eligibilityContext(ctx, kind), level: ctx.level + 1 }
      const next = allMeta()
        .filter((m) => m.family === family && m.level === ctx.level + 1 && difficultyOf(m) > outgrown.difficulty && !ineligibility(m, stepCtx))
        .sort((a, b) => difficultyOf(a) - difficultyOf(b) || a.id.localeCompare(b.id))[0]
      if (!next || candidates.some((c) => c.meta.id === next.id)) continue
      ctx.stepUp.add(next.id)
      candidates.push(candidateFor(next))
    }
  // Progression trends feed a feature; rescore now that every trend is known.
  for (const c of candidates) Object.assign(c, scoreCandidate(c.meta, ctx))

  // Low-value fillers (for example an exact repeat of yesterday when nothing
  // is needed) are dropped when enough worthwhile candidates remain.
  // The mirror of "outgrown": a bodyweight movement this person can't yet do
  // for the bottom of its range gives way to an easier version of the same
  // movement that they can (push-ups from the knees before full push-ups).
  const beyond = (c) => !c.def.weighted && Boolean(ctx.strengthFit?.get(c.meta.id)?.flags?.includes('below-range'))
  const tooHard = new Set(
    candidates
      .filter(
        (c) =>
          beyond(c) &&
          candidates.some(
            (e) => e !== c && e.meta.family === c.meta.family && !e.def.weighted && e.def.type === 'reps' && difficultyOf(e.meta) < difficultyOf(c.meta) && !beyond(e),
          ),
      )
      .map((c) => c.meta.id),
  )
  const usable = tooHard.size ? candidates.filter((c) => !tooHard.has(c.meta.id)) : candidates
  const worthwhile = usable.filter((c) => c.score >= SELECTION.minScore)
  const pool = worthwhile.length >= ctx.minItems ? worthwhile : usable
  const select = (from, context = ctx) =>
    context.selection === 'greedy' ? selectGreedy(from, context) : selectBeam(from, context)
  let chosen = movementMode ? [] : select(pool)
  // A session someone asked for should be a real session. When the strong
  // picks leave it well short (few remain once the week's work is done, or
  // they clash with each other), fill from the next best candidates.
  if (!movementMode && !ctx.easy)
    for (const step of SELECTION.fill) {
      const enough = Math.max(
        ctx.minItems,
        step.share ? Math.ceil(ctx.maxItems * step.share) : ctx.maxItems - step.spare,
      )
      if (chosen.length >= enough) continue
      const wider = usable.filter((c) => c.score >= step.minScore)
      if (wider.length <= chosen.length) continue
      const filled = select(wider, { ...ctx, minItems: enough, maxPerPattern: SELECTION.fillMaxPerPattern })
      if (filled.length > chosen.length) chosen = filled
    }
  const items = allocateSets(chosen, ctx)

  // Validation: everything chosen must still pass every hard rule and fit the time.
  const eligibilityCheck = eligibilityContext(ctx, kind)
  const stepCheck = { ...eligibilityCheck, level: ctx.level + 1 }
  const violations = chosen
    .filter((c) => ineligibility(c.meta, ctx.stepUp.has(c.meta.id) ? stepCheck : eligibilityCheck))
    .map((c) => c.meta.id)
  if (violations.length || planSeconds(items) + ctx.easeIn > ctx.budget)
    throw new Error(`Recommendation failed validation: ${violations.join(', ') || 'time'}`)

  const plan = finishPlan(ctx, chosen, items, screen, candidates)
  // Full trace on request only (debugging and evaluation; never shown in the UI).
  if (options.trace)
    plan.decision.trace = [...candidates]
      .sort((a, b) => b.score - a.score)
      .map((c) => ({
        exId: c.meta.id,
        score: Math.round(c.score * 1000) / 1000,
        chosen: chosen.some((x) => x.meta.id === c.meta.id),
        features: Object.fromEntries(
          Object.entries(c.features)
            .filter(([, v]) => typeof v === 'number' && v !== 0)
            .map(([k, v]) => [k, Math.round(v * 1000) / 1000]),
        ),
      }))
  return plan
}

function codesFor(c, ctx) {
  const f = c.features
  const codes = []
  if (f.rollover > 0.05) codes.push('rollover')
  if (f.replacement) codes.push('remembered-swap')
  if (f.preference > 0.15) codes.push('learned-preference')
  if (f.focus >= 1) codes.push('focus')
  if (f.sport > 0) codes.push('sport')
  if (f.need > 0.4) codes.push('need')
  if (f.goal >= 0.85) codes.push('goal')
  if (f.practice) codes.push('practice')
  if (f.muscleOverlap > 0.4) codes.push('recent-overlap')
  if (c.sample.exploratory && ctx.maxExplore && c.explorable) codes.push('exploring')
  if (c.progression?.up) codes.push('progression')
  if (ctx.stepUp?.has(c.meta.id)) codes.push('step-up')
  if (f.harder) codes.push('harder-version')
  return codes
}

function sideFor(c, ctx) {
  const p = ctx.p
  return p.sideTestConfirmed &&
    !ctx.state.settings?.display?.metricLight &&
    p.sideTestDate >= addDays(ctx.today, -42) &&
    p.ageGroup === '18+' &&
    !ctx.easy &&
    p.sideExercise === c.meta.id &&
    ['db-row', 'biceps-curl', 'split-squat'].includes(c.meta.id) &&
    new Date(ctx.today + 'T12:00:00').getDate() % 2 === 0
    ? p.weakerSide
    : ''
}

function finishPlan(ctx, chosen, items, screen, candidates) {
  // Order: compound work first (heaviest setups and lower body first), then
  // accessories; ties by score, then a seeded tiebreak.
  const roleRank = { compound: 0, accessory: 1, isolation: 2, control: 3 }
  const patternRank = { squat: 0, hinge: 1, lunge: 2, 'push-h': 3, 'pull-h': 4, 'push-v': 5, 'pull-v': 6 }
  const pairs = chosen
    .map((c, i) => ({ c, item: items[i] }))
    .sort(
      (a, b) =>
        (roleRank[a.c.meta.role] ?? 4) - (roleRank[b.c.meta.role] ?? 4) ||
        (a.c.meta.role === 'compound' ? b.c.meta.setupSec - a.c.meta.setupSec : 0) ||
        (patternRank[a.c.meta.pattern] ?? 9) - (patternRank[b.c.meta.pattern] ?? 9) ||
        b.c.score - a.c.score,
    )
  // Test sets are offered for the first lifts only; the rest wait their turn.
  let offers = 0
  for (const pair of pairs) {
    if (!pair.item.offer || ++offers <= TEST.maxPerSession) continue
    const { offer: _later, ...kept } = pair.item
    pair.item = kept
    if (pair.c.progression?.offer) {
      const { offer: _dropped, ...progression } = pair.c.progression
      pair.c = { ...pair.c, progression }
    }
  }
  const entries = pairs.map(({ c, item }) => {
    const codes = codesFor(c, ctx)
    const side = sideFor(c, ctx)
    const areaLabel = (MUSCLE_AREA[c.meta.primary[0]] || c.def.muscle).toLowerCase()
    const entry = {
      exId: c.meta.id,
      codes,
      weighted: Boolean(c.def.weighted),
      unilateral: item.unilateral,
      progression: c.progression,
      side,
      areaLabel,
      ...(codes.includes('harder-version') && ctx.outgrownFamilies?.get(c.meta.family)
        ? { harderThan: findExercise(ctx.outgrownFamilies.get(c.meta.family).exId)?.name }
        : {}),
    }
    return {
      item: {
        ...item,
        note: itemNote(entry, ctx),
        sideExtra: side ? { side, reps: 1, lastSetOnly: true } : null,
      },
      entry,
      c,
    }
  })
  const planItems = entries.map((e) => e.item)
  const included = new Set(planItems.map((i) => i.exId))
  const carried = ctx.rollover.filter(
    (cand) =>
      included.has(cand.exId) ||
      planItems.some(
        (i) =>
          metaOf(i.exId)?.family === cand.family &&
          entries.find((e) => e.item === i)?.entry.codes.includes('rollover'),
      ),
  )
  const rolloverItem = entries.find((e) => e.entry.codes.includes('rollover'))
  // "X is back" only when X was missing from the last two strength sessions,
  // so a favourite that simply alternates days isn't announced every time.
  const recentStrength = ctx.history.filter((w) => !['sport', 'recovery', 'pump'].includes(w.kind)).slice(-2)
  const inLast = new Set(
    recentStrength.flatMap((w) => (w.exercises || []).filter((e) => (e.sets || []).some((s) => s.kind !== 'warmup' && s.status !== 'skipped')).map((e) => e.exId)),
  )
  const preferredItem = entries.find(
    (e) => e.entry.codes.includes('learned-preference') && ctx.signals.get(e.item.exId)?.completions && !inLast.has(e.item.exId),
  )
  const exploringItem = entries.find((e) => e.entry.codes.includes('exploring'))
  const recentAreas = BALANCE_AREAS.filter((a) => (ctx.exposure.area[a]?.recent || 0) >= ctx.capacity * 0.6)
  const facts = {
    mode: ctx.unwell ? 'movement' : ctx.easy ? 'lighter' : 'normal',
    items: planItems.length,
    returning: ctx.returning,
    awayDays: ctx.awayDays,
    minutes: ctx.minutes,
    estimatedMinutes: Math.round(((planSeconds(planItems) + ctx.easeIn) * ctx.pace) / 60),
    short: ctx.shortSession,
    goal: ctx.goal,
    experience: ctx.experience,
    quiet: ctx.quiet,
    seated: ctx.movement?.position === 'seated',
    movementSummary: ctx.movement ? movementSummary(ctx.movement) : null,
    scheduleNote: ctx.schedule.note || null,
    sportsLine: ctx.p.sports?.length
      ? `${ctx.sportPriority === 'sport' ? 'Sport first' : ctx.sportPriority === 'goal' ? 'Goal first' : 'Sport and goal shared'}: ${ctx.p.sports.map((id) => sportById(id).name).join(', ')}.`
      : null,
    focusSource: ctx.focusSource,
    photoEvidence: ctx.photoEvidence,
    // Areas behind the person's other lifts that today's plan trains directly.
    weakAreas: (ctx.weakAreas || []).filter((a) => planItems.some((i) => (exerciseProfile(i.exId)?.areas?.[a] || 0) >= 0.3)),
    sore: ctx.r.sore,
    pain: ctx.r.pain,
    recentAreas,
    // A very hard session that worked muscles: lighter if today uses them, or rested.
    tough: Boolean(ctx.tough) && ctx.toughMuscles.size > 0,
    toughRested: !planItems.some((i) => trainsAny(i.exId, ctx.toughMuscles)),
    unwell: ctx.unwell,
    recentUnwell: ctx.recentUnwell,
    sportSoon: ctx.r.sportSoon,
    flagged: ctx.flaggedAreas.size > 0,
    bodyweightOnly: ctx.place.base !== 'gym' && !ctx.caps.size,
    rolloverExercise: rolloverItem ? findExercise(rolloverItem.item.exId)?.name : null,
    preferredExercise: !rolloverItem && preferredItem ? findExercise(preferredItem.item.exId)?.name : null,
    exploring: exploringItem ? findExercise(exploringItem.item.exId)?.name : null,
    planGroup: regionGroup(planItems),
    ...recentGroupFact(ctx),
  }
  const decision = {
    engine: ENGINE_VERSION,
    rules: RULES,
    seed: ctx.seed,
    strategy: ctx.strategy,
    selection: ctx.selection,
    selectionObjective: selectionValue(chosen, ctx),
    facts,
    excluded: screen.excluded,
    eligible: candidates.length,
    items: entries.map((e) => ({
      exId: e.item.exId,
      codes: e.entry.codes,
      score: Math.round(e.c.score * 1000) / 1000,
      features: Object.fromEntries(
        Object.entries(e.c.features)
          .filter(([, v]) => typeof v === 'number')
          .map(([k, v]) => [k, Math.round(v * 1000) / 1000]),
      ),
      exploration: {
        exploratory: e.c.sample.exploratory,
        mean: Math.round(e.c.sample.mean * 1000) / 1000,
        sampled: Math.round(e.c.sample.value * 1000) / 1000,
      },
      progression: e.c.progression,
      evidence: [
        ...(e.c.features.rolloverSource ? [`rollover:${e.c.features.rolloverSource}`] : []),
        ...(ctx.signals.get(e.item.exId)?.completions
          ? [`completions:${ctx.signals.get(e.item.exId).completions}`]
          : []),
      ],
    })),
    uncertainty: {
      historySessions: ctx.history.length,
      exploratoryItems: entries.filter((e) => e.c.sample.exploratory).length,
      learnedExercises: [...ctx.signals.values()].filter((s) => s.sources.explicit || s.sources.inferred)
        .length,
    },
  }
  const top = headline(decision)
  const reasons = reasonLines(decision)
  const firstSession = !ctx.workouts.some((w) => !w.sample && !['sport', 'recovery'].includes(w.kind))
  const focusLine =
    top?.text ||
    ctx.schedule.note ||
    (ctx.movement?.position === 'seated'
      ? 'Light seated movement, at your own pace.'
      : trainingFocus({
          items: planItems,
          readiness: ctx.r,
          recentMuscles: new Set(),
          sports: ctx.p.sports || [],
          sportPriority: ctx.sportPriority,
          focus: ctx.focus,
          focusSource: ctx.focusSource,
          easy: ctx.easy,
          firstSession,
        }))
  return {
    id: `daily-${ctx.today}`,
    firstSession,
    kind: 'adaptive',
    name: trainingTitle(planItems, { short: ctx.shortSession }),
    focus: focusLine,
    items: planItems,
    requestedMinutes: ctx.minutes,
    pace: ctx.pace,
    estimatedSeconds: Math.round((planSeconds(planItems) + ctx.easeIn) * ctx.pace),
    lockedTargets: true,
    location: ctx.place.id,
    placeName: ctx.place.name,
    readiness: ctx.r,
    movement: ctx.movement,
    // For the live workout: muscles to keep lighter when it re-plans.
    lighterMuscles: [...ctx.lighterMuscles],
    schedule: {
      next: ctx.schedule.next,
      lighter: ctx.schedule.lighter,
      systemic: Boolean(ctx.schedule.systemic),
      muscles: ctx.schedule.muscles,
      overlap: Boolean(ctx.schedule.overlap),
      preparation: ctx.schedule.preparation,
      reasonEvent: ctx.schedule.reasonEvent,
      reasonPhase: ctx.schedule.reasonPhase,
    },
    reasons,
    explanation: top,
    alternatives: alternativesFor(ctx),
    planning: {
      carriedFrom: carried.map((c) => c.source),
      profileGoal: ctx.goal,
      date: ctx.today,
      shortSession: ctx.shortSession,
      engine: ENGINE_VERSION,
      rules: RULES,
      seed: ctx.seed,
      // Compact reason codes travel with the saved workout; the full record stays in memory.
      decision: {
        headline: top?.code || null,
        items: decision.items.map((i) => ({ exId: i.exId, codes: i.codes })),
      },
    },
    decision,
  }
}

function alternativesFor(ctx) {
  const out = []
  if (ctx.unwell || ctx.easy || ctx.r.energy === 'low')
    out.push({ kind: 'movement', label: 'Short movement session', minutes: 10 })
  if (ctx.unwell || ctx.r.energy === 'low' || ctx.tough) out.push({ kind: 'rest', label: 'Rest today' })
  return out
}

// ── Gentle movement: for unwell days, or as a low-readiness alternative ──
const GENTLE_ORDER = [
  'marching',
  'spine-mobility',
  'hip-mobility',
  'shoulder-mobility',
  'hamstring-mobility',
  'scapular-control',
  'core-brace',
  'knee-control',
  'calf',
]

/** A short, easy movement session: no loading, no exploration, nothing to make up. */
export function recommendMovement(state, options) {
  const ctx = planningContext(state, { ...options, shortSession: true })
  const minutes = Math.min(15, Math.max(5, Number(options.minutes) || 10))
  const seated = ctx.movement?.position === 'seated'
  const base = eligibilityContext(ctx, 'mobility')
  const kinds = seated ? ['seated'] : ['mobility', 'warmup', 'strength']
  const pool = []
  for (const family of GENTLE_ORDER) {
    const pick = (GENTLE_IDS[family] || [])
      .filter(
        (m) => m.impact === 0 && !m.equipment.length && ['stretch', 'drill', 'control'].includes(m.role),
      )
      .filter((m) => kinds.some((kind) => m.kinds.includes(kind) && !ineligibility(m, { ...base, kind })))
      .sort((a, b) => a.id.localeCompare(b.id))[0]
    if (pick) pool.push(pick)
  }
  const items = []
  const budget = minutes * 60 / ctx.pace - TIMING.easeInSec.short
  for (const meta of pool) {
    const def = findExercise(meta.id)
    const restSec = Math.max(15, MIN_REST[meta.role] ?? 15)
    const item =
      def.type === 'time'
        ? { exId: meta.id, sets: 1, sec: 45, restSec }
        : { exId: meta.id, sets: 1, reps: 8, restSec, unilateral: Boolean(meta.perSide) }
    item.note = 'Easy and comfortable. Stop whenever you like.'
    if (planSeconds([...items, item]) <= budget) items.push(item)
    if (items.length >= 5) break
  }
  const facts = { mode: 'movement', items: items.length, minutes, unwell: ctx.unwell }
  return {
    id: `movement-${ctx.today}`,
    kind: 'recovery',
    name: items.length ? 'Gentle movement' : 'Rest day',
    focus: headline({ facts }).text,
    items,
    requestedMinutes: minutes,
    pace: ctx.pace,
    estimatedSeconds: Math.round((planSeconds(items) + TIMING.easeInSec.short) * ctx.pace),
    lockedTargets: true,
    location: ctx.place.id,
    placeName: ctx.place.name,
    readiness: ctx.r,
    movement: ctx.movement,
    reasons: [
      ...(ctx.unwell ? ['You said you’re not feeling well, so nothing strenuous is planned.'] : []),
      'Easy movement only. Nothing here is owed or made up later.',
      'Resting instead is a good choice too.',
    ],
    explanation: headline({ facts }),
    alternatives: [{ kind: 'rest', label: 'Rest today' }],
    planning: { date: ctx.today, purpose: 'movement', engine: ENGINE_VERSION, rules: RULES, carriedFrom: [] },
    decision: {
      engine: ENGINE_VERSION,
      rules: RULES,
      facts,
      items: items.map((i) => ({ exId: i.exId, codes: ['gentle'] })),
    },
  }
}

const GENTLE_IDS = Object.fromEntries(
  GENTLE_ORDER.map((family) => [family, allMeta().filter((m) => m.family === family)]),
)
