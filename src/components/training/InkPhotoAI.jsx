// The photo step at the end of first-run setup, and for adults the optional AI
// look-over that follows it. Photos stay on the phone unless they say yes on
// the permission screen. What the last three screens show is what the review
// returned: the two areas it rated highest, then every other area with the
// level it gave (one, two or three marks). Approving it is what lets the plan
// lean in (lib/engine/photo-focus.js).
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../store/AppContext.jsx'
import { PHOTO_ANGLES, PHOTO_REVIEW_UNAVAILABLE } from '../../lib/photos.js'
import usePhotoReviewAvailability from '../../lib/usePhotoReviewAvailability.js'
import { BODY_RENDER } from '../../lib/body-regions.js'
import { photoDraft } from '../../lib/photo-draft.js'
import { RetakeError, runPhotoReview } from '../../lib/photo-review-run.js'
import {
  PRIORITY_AREAS,
  PRIORITY_GROUPS,
  areaLabel,
  focusFromPriorities,
  priorityWords,
  rankPriorities,
  restWords,
} from '../../lib/photo-priorities.js'
import { uid } from '../../lib/id.js'
import { InfoButton } from '../AppInformation.jsx'
import { CHECK, Kicker, Svg, Title, firstName } from './ink-kit.jsx'
import { reducedMotion } from './story-kit.jsx'
import './ink-photo.css'

const SEND = ['M4 12l16-8-6 16-2.5-6.5z', 'M11.5 13.5L20 4']
const PHONE = ['M8.5 2.5h7a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z', 'M11 18.5h2']
const ASK = ['M20 12a8 8 0 1 1-3-6.2', 'M20 4v4h-4']
/** Where the scan line sits on a full-length photo for each area, top to bottom (%). */
const SCAN_AT = {
  shoulders: 17,
  chest: 22,
  upperBack: 20,
  biceps: 25,
  triceps: 27,
  core: 32,
  lowerBack: 35,
  glutes: 43,
  quads: 52,
  hamstrings: 56,
  calves: 76,
}

/** Tally marks for a level: one, two or three strokes. */
function Marks({ level, className = '', style }) {
  return (
    <span className={`ph-marks ${className}`} aria-hidden="true" style={style}>
      {Array.from({ length: level }, (_, i) => (
        <i key={i} style={{ '--i': i }} />
      ))}
    </span>
  )
}

/** The photos waiting on this phone, if any. */
function useDraft() {
  const [draft, setDraft] = useState(undefined)
  useEffect(() => {
    let live = true
    photoDraft('read')
      .then((d) => live && setDraft(d?.photos && PHOTO_ANGLES.every((a) => d.photos[a]) ? d : null))
      .catch(() => live && setDraft(null))
    return () => {
      live = false
    }
  }, [])
  return draft
}

/** The sealed capsule these photos already went into, if any. */
const capsuleBase = (profile) => {
  const c = profile?.photoCapsule
  return c?.checkinId ? { id: c.checkinId, capsule: { sealedOn: c.sealedOn, opensOn: c.opensOn } } : null
}

/** Save the photos as a check-in, with the review when there is one. A capsule keeps its id and seal. */
function useSavePhotos() {
  const { saveCheckin, today } = useApp()
  return async (draft, review = null, base = null) => {
    const checkin = {
      id: base?.id || uid(),
      ...(base?.capsule ? { capsule: base.capsule } : {}),
      date: base?.capsule?.sealedOn || today,
      createdAt: Date.now(),
      photoCount: 3,
      previews: Object.fromEntries(PHOTO_ANGLES.map((a) => [a, draft.photos[a].preview])),
      review,
      ...(draft.synthetic ? { synthetic: true, sample: true } : {}),
    }
    await saveCheckin(checkin)
    void photoDraft('clear').catch(() => {})
    return checkin
  }
}

/** The saved check-in these steps are about, once there is one. */
function useReviewed(profile) {
  const { state, photoPreviews } = useApp()
  const found = state.checkins.find((c) => c.id === profile.baselinePhotoId && c.review)
  const checkin =
    found && !found.previews && photoPreviews?.[found.id]
      ? { ...found, previews: photoPreviews[found.id] }
      : found
  return { checkin, rank: rankPriorities(checkin?.review) }
}

/**
 * Leave the AI steps with the photos kept on the phone and no review. A draft
 * is saved first; with no draft left, they just move on.
 */
function useKeepPrivate({ finishPhotos, profile }) {
  const save = useSavePhotos()
  const { toast } = useApp()
  const [busy, setBusy] = useState(false)
  const sealed = capsuleBase(profile)
  return [
    busy,
    async (draft, patch = {}) => {
      if (busy) return
      setBusy(true)
      try {
        // Capsule photos are already saved: drop the copy kept for the look-over.
        if (sealed) {
          void photoDraft('clear').catch(() => {})
          finishPhotos({ baselineMode: profile.baselineMode === 'test' ? 'test' : 'photos', baselinePhotoId: sealed.id, ...patch })
          return
        }
        const checkin = draft ? await save(draft) : null
        finishPhotos({
          ...(checkin
            ? { baselineMode: checkin.synthetic ? 'test' : 'photos', baselinePhotoId: checkin.id }
            : { baselineMode: 'photos' }),
          ...patch,
        })
      } catch {
        setBusy(false)
        toast('Your photos couldn’t be saved. Free up space and try again.', 'info')
      }
    },
  ]
}

/* ── Ask ──────────────────────────────────────────────────────────── */

export function PhotoAsk({ headingRef, profile, onPhotos, onSkip, choose }) {
  return (
    <div className="ph-screen">
      <div className="ph-frames" aria-hidden="true">
        {['Front', 'Side', 'Back'].map((v) => (
          <span key={v}>
            <i />
            {v}
          </span>
        ))}
      </div>
      <Title headingRef={headingRef} style={{ marginTop: 30, fontSize: 40 }}>
        Take your starting photos?
      </Title>
      <p className="ph-sub">Front, side and back. They stay on your phone.</p>
      <div className="ink-foot ph-foot">
        <button type="button" className="ink-cta" onClick={onPhotos}>
          Take photos
        </button>
        <button type="button" className="ink-link" onClick={onSkip}>
          Not now
        </button>
        {profile.ageGroup !== 'under-13' && (
          <button
            type="button"
            className="ink-link ph-quiet"
            onClick={() => choose({ baselineMode: 'manual' })}
          >
            Just height and weight
          </button>
        )}
      </div>
    </div>
  )
}

/* ── The offer ────────────────────────────────────────────────────── */

export function PhotoOffer(props) {
  const { headingRef, profile, onNext, goTo } = props
  const draft = useDraft()
  const { checkin } = useReviewed(profile)
  const [busy, keepPrivate] = useKeepPrivate(props)
  const available = usePhotoReviewAvailability(true, import.meta.env.DEV && Boolean(draft?.synthetic))
  // Already looked over (they came back): go on to what it found.
  const ready = Boolean(checkin) || Boolean(draft)
  if (available !== true && !checkin) {
    return <PhotoPrivate headingRef={headingRef} available={available} busy={busy}
      onContinue={draft === undefined ? null : () => keepPrivate(draft)} />
  }
  return (
    <div className="ph-screen">
      <div className="ph-offer">
        <div className="ph-offer-top">
          <Marks level={3} className="ph-card-marks ph-spark" />
          <span className="ph-thumbs">
            {PHOTO_ANGLES.map((a) =>
              draft?.photos[a]?.preview || checkin?.previews?.[a] ? (
                <img key={a} src={draft?.photos[a]?.preview || checkin.previews[a]} alt="" />
              ) : (
                <i key={a} />
              ),
            )}
          </span>
        </div>
        <p className="ph-offer-line">An optional review</p>
      </div>
      <Title headingRef={headingRef} style={{ marginTop: 28, fontSize: 40 }}>
        Want a second look?
      </Title>
      <p className="ph-sub">Tally’s AI can suggest areas to work on. You choose whether to use them.</p>
      <div className="ink-foot ph-foot">
        {draft === null && !checkin ? (
          <button type="button" className="ink-cta" onClick={() => goTo('photos')}>
            Take photos again
          </button>
        ) : (
          <button type="button" className="ink-cta" disabled={!ready || busy} onClick={onNext}>
            Look over my photos
          </button>
        )}
        <button
          type="button"
          className="ink-link"
          disabled={busy || draft === undefined}
          onClick={() =>
            // Changed their mind after a look-over: the plan stops using it.
            checkin
              ? keepPrivate(null, {
                  baselineReviewed: false,
                  ...(profile.focusCheckinId === checkin.id
                    ? { confirmedFocus: [], focusCheckinId: null }
                    : {}),
                })
              : keepPrivate(draft)
          }
        >
          Keep them to myself
        </button>
      </div>
    </div>
  )
}

/* ── Permission ───────────────────────────────────────────────────── */

const ROWS = [
  [SEND, 'Sent to our AI partner', 'Your 3 photos and goal. Named in Privacy.'],
  [PHONE, 'Tally doesn’t keep them', 'Our partner may hold them up to 30 days for safety checks.'],
  [ASK, 'Asked every time', 'Say no and everything else still works.'],
]
export function PhotoAllow(props) {
  const { headingRef, onNext } = props
  const draft = useDraft()
  const [agreed, setAgreed] = useState(false)
  const [busy, keepPrivate] = useKeepPrivate(props)
  const available = usePhotoReviewAvailability(true, import.meta.env.DEV && Boolean(draft?.synthetic))
  if (available !== true) {
    return <PhotoPrivate headingRef={headingRef} available={available} busy={busy}
      onContinue={draft === undefined ? null : () => keepPrivate(draft)} />
  }
  return (
    <div className="ph-screen">
      <Kicker>18 and over</Kicker>
      <Title headingRef={headingRef} style={{ fontSize: 40 }}>
        Before they’re sent
      </Title>
      <ul className="ph-rows">
        {ROWS.map(([icon, title, sub]) => (
          <li key={title}>
            <span className="ph-row-icon">
              <Svg d={icon} size={24} />
            </span>
            <span>
              {title}
              <small>{sub}</small>
            </span>
          </li>
        ))}
      </ul>
      <label className={`ph-agree ${agreed ? 'is-on' : ''}`}>
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span className="ph-box" aria-hidden="true">
          {agreed && <Svg d={CHECK} size={16} width={3} />}
        </span>
        <span>I’m 18 or over, and these are my photos</span>
      </label>
      <p className="ph-legal">
        A look-over isn’t medical advice. <InfoButton page="privacy" className="ph-legal-link" />
      </p>
      <div className="ink-foot ph-foot">
        <button type="button" className="ink-cta" disabled={!agreed || busy} onClick={onNext}>
          Send them
        </button>
        <button
          type="button"
          className="ink-link"
          disabled={busy || draft === undefined}
          onClick={() => keepPrivate(draft)}
        >
          Not now
        </button>
      </div>
    </div>
  )
}

function PhotoPrivate({ headingRef, available, busy, onContinue }) {
  return (
    <div className="ph-screen">
      <Title headingRef={headingRef}>Keep your photos private</Title>
      <p className="ph-sub">{available === null ? 'Checking online review…' : 'Online review is unavailable.'}</p>
      <div className="ink-foot ph-foot">
        <button type="button" className="ink-cta" disabled={busy || !onContinue} onClick={onContinue}>
          Continue without review
        </button>
      </div>
    </div>
  )
}

/* ── The look-over ────────────────────────────────────────────────── */

const STEP_MS = 520
export function PhotoRead(props) {
  const { headingRef, profile, set, name, onNext, goTo } = props
  const { checkin: done, rank: doneRank } = useReviewed(profile)
  const save = useSavePhotos()
  const [busy, keepPrivate] = useKeepPrivate(props)
  const calm = useRef(reducedMotion()).current
  const [draft, setDraft] = useState(undefined)
  const [phase, setPhase] = useState(done ? 'done' : 'checking')
  const [checked, setChecked] = useState({})
  const [tick, setTick] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const N = PRIORITY_AREAS.length

  // Run the real review once per attempt.
  useEffect(() => {
    if (done) return undefined
    const request = new AbortController()
    let live = true
    ;(async () => {
      const d = await photoDraft('read').catch(() => null)
      if (!live) return
      if (!d?.photos || !PHOTO_ANGLES.every((a) => d.photos[a])) {
        setDraft(null)
        setError({ retake: 'front', text: 'Your photos aren’t on this phone any more.' })
        setPhase('error')
        return
      }
      setDraft(d)
      try {
        const review = await runPhotoReview({
          photos: d.photos,
          goal: profile.goal,
          synthetic: Boolean(d.synthetic),
          simulate: import.meta.env.DEV && Boolean(d.synthetic),
          signal: request.signal,
          onCheck: (a, q) => live && q.usable && setChecked((c) => ({ ...c, [a]: true })),
          onStep: (label) =>
            live && label.startsWith('Reviewing') && setPhase((p) => (p === 'checking' ? 'looking' : p)),
        })
        if (!live || !review) return
        const checkin = await save(d, review, capsuleBase(profile))
        if (!live) return
        set({ baselinePhotoId: checkin.id, baselineReviewed: true })
        setResult(review)
      } catch (e) {
        if (!live || e.name === 'AbortError') return
        setError(
          e instanceof RetakeError
            ? {
                retake: e.angle,
                text: `Your ${e.angle} photo needs a retake.`,
                detail: e.message.replace(/^\w+:\s*/, ''),
              }
            : e.message === PHOTO_REVIEW_UNAVAILABLE
              ? { text: 'Online review is unavailable.', unavailable: true }
              : { text: 'Couldn’t look them over right now.' },
        )
        setPhase('error')
      }
    })()
    return () => {
      live = false
      request.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one review per attempt
  }, [attempt])

  // A simulated review skips the per-view checks: start looking at once.
  useEffect(() => {
    if (phase === 'checking' && Object.keys(checked).length === 3) setPhase('looking')
  }, [checked, phase])
  // Step through the areas while it works; finish only when the answer is in.
  useEffect(() => {
    if (phase !== 'looking') return undefined
    if (result && (calm || tick >= N)) {
      setPhase('done')
      return undefined
    }
    const timer = setTimeout(() => setTick((t) => t + 1), result && tick >= N - 1 ? STEP_MS / 2 : STEP_MS)
    return () => clearTimeout(timer)
  }, [phase, tick, result, calm, N])

  const rank = done ? doneRank : rankPriorities(result)
  const area = PRIORITY_AREAS[tick % N][0]
  const seen = Math.min(tick + 1, result ? N : N - 1)
  const finishing = phase === 'looking' && tick >= N - 1 && !result
  const progress =
    phase === 'done'
      ? 1
      : phase === 'looking'
        ? 0.3 + 0.65 * (seen / N)
        : 0.08 + 0.07 * Object.keys(checked).length
  // A capsule stays sealed while it is looked over: no photo on screen.
  const preview = profile.photoCapsule?.checkinId ? null : draft?.photos?.front?.preview || done?.previews?.front
  const who = firstName(name || '')
  const standouts = rank?.top.length || 0
  return (
    <div className="ph-screen ph-read">
      <p className="ink-kicker ph-read-kicker">{who ? `${who}’s photos` : 'Your photos'}</p>
      <div className="ph-bar" aria-hidden="true">
        <i style={{ transform: `scaleX(${progress})` }} />
      </div>
      <div className={`ph-scan ${phase === 'done' ? 'is-done' : ''}`}>
        {/* A sealed capsule keeps its photo hidden: the figure stands in for it. */}
        {preview ? <img src={preview} alt="" /> : <img className="ph-scan-stand-in" src={BODY_RENDER.front} alt="" />}
        {phase === 'looking' && !finishing && (
          <span className="ph-line" style={{ top: `${SCAN_AT[area]}%` }} />
        )}
        {finishing && <span className="ph-line ph-line--sweep" />}
        {phase === 'checking' && (
          <span className="ph-views">
            {PHOTO_ANGLES.map((a) => (
              <b key={a} className={checked[a] ? 'is-on' : ''}>
                {checked[a] && <Svg d={CHECK} size={12} width={3.4} />}
                {a}
              </b>
            ))}
          </span>
        )}
        {phase === 'done' &&
          rank?.top.map((id, i) => (
            <span
              key={id}
              className={`ph-mark ${i ? 'is-right' : ''}`}
              style={{ top: `${SCAN_AT[id]}%`, '--i': i }}
            >
              <b>{areaLabel(id)}</b>
            </span>
          ))}
      </div>
      <div className="ph-zone" aria-live="polite">
        {phase === 'checking' && <p className="ph-looking">Checking your photos…</p>}
        {phase === 'looking' && (
          <>
            <p className="ph-looking">{finishing ? 'Putting it together…' : 'Looking at'}</p>
            {!finishing && (
              <p key={area} className="ph-area">
                {areaLabel(area)}
              </p>
            )}
          </>
        )}
        {phase === 'done' && (
          <>
            <Title headingRef={headingRef} className="ph-hook">
              {standouts
                ? `${who ? `${who}, ` : ''}${standouts === 1 ? 'one stands out.' : `${standouts} stand out.`}`
                : 'Balanced all round.'}
            </Title>
            <p className="ph-hook-sub">
              Out of {N}.{' '}
              {standouts
                ? `Your plan leans into ${standouts === 1 ? 'it' : 'both'}.`
                : 'Your plan keeps them even.'}
            </p>
          </>
        )}
        {phase === 'error' && (
          <>
            <Title headingRef={headingRef} className="ph-hook" style={{ fontSize: 34 }}>
              {error?.text}
            </Title>
            {error?.detail && <p className="ph-hook-sub">{error.detail}</p>}
          </>
        )}
      </div>
      {phase !== 'error' && (
        <div className="ph-count">
          <span className="ph-dots" aria-hidden="true">
            {PRIORITY_AREAS.map(([id], i) => (
              <i
                key={id}
                className={`${phase === 'done' || (phase === 'looking' && i < seen) ? 'is-on' : ''} ${phase === 'done' && rank?.top.includes(id) ? 'is-top' : ''}`}
              />
            ))}
          </span>
          <small>
            {phase === 'checking'
              ? `${Object.keys(checked).length} of 3 views`
              : `+${phase === 'done' ? N : seen} checked`}
          </small>
        </div>
      )}
      <div className="ink-foot ph-foot">
        {phase === 'done' && (
          <button
            type="button"
            className="ink-cta ph-pulse"
            onClick={() => (standouts ? onNext() : goTo('photo-rest'))}
          >
            {standouts ? 'See what stands out' : 'See every area'}
          </button>
        )}
        {phase === 'error' && (
          <>
            {error?.retake ? (
              <button type="button" className="ink-cta" onClick={() => goTo('photos')}>
                Retake photos
              </button>
            ) : !error?.unavailable && (
              <button
                type="button"
                className="ink-cta"
                onClick={() => {
                  setError(null)
                  setChecked({})
                  setTick(0)
                  setPhase('checking')
                  setAttempt((n) => n + 1)
                }}
              >
                Try again
              </button>
            )}
            <button type="button" className={error?.unavailable ? 'ink-cta' : 'ink-link'} disabled={busy} onClick={() => keepPrivate(draft)}>
              Continue without review
            </button>
          </>
        )}
      </div>
    </div>
  )
}

/* ── What it found ────────────────────────────────────────────────── */

function Progress({ at }) {
  return (
    <div className="ph-steps" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <i key={i} className={i <= at ? 'is-on' : ''} />
      ))}
    </div>
  )
}

function Standout({ headingRef, profile, onNext, goTo, rankAt }) {
  const { rank } = useReviewed(profile)
  const id = rank?.top[rankAt]
  // Nothing to show here (an old draft, or fewer than two stand out).
  useEffect(() => {
    if (!id) goTo(rank ? 'photo-rest' : 'photo-read')
  }, [id, rank, goTo])
  if (!id) return null
  const { line, sub } = priorityWords(profile, id, rankAt)
  const last = rankAt === rank.top.length - 1
  return (
    <div className="ph-screen">
      <Progress at={rankAt} />
      <div className="ph-card">
        <p className="ph-card-kicker">{rankAt === 0 ? 'Top priority' : 'Next priority'}</p>
        <div>
          <Marks level={3} className="ph-card-marks" />
          <h2>{areaLabel(id)}</h2>
        </div>
      </div>
      <Title headingRef={headingRef} style={{ marginTop: 28, fontSize: 40 }}>
        {line}
      </Title>
      <p className="ph-sub">{sub}</p>
      <div className="ink-foot ph-foot">
        <button type="button" className="ink-cta" onClick={() => (last ? goTo('photo-rest') : onNext())}>
          Next
        </button>
      </div>
    </div>
  )
}
export const PhotoTop = (props) => <Standout {...props} rankAt={0} />
export const PhotoNext = (props) => <Standout {...props} rankAt={1} />

const STAGGER = 0.24
export function PhotoRest({ headingRef, profile, finishPhotos, goTo }) {
  const { checkin, rank } = useReviewed(profile)
  useEffect(() => {
    if (!rank) goTo('photo-read')
  }, [rank, goTo])
  if (!rank) return null
  const order = PRIORITY_GROUPS.flatMap(([, ids]) => ids).filter((id) => rank.rest.includes(id))
  const count = order.length
  const leave = (apply) =>
    finishPhotos({
      baselineMode: checkin.synthetic ? 'test' : 'photos',
      baselinePhotoId: checkin.id,
      ...(apply && !checkin.synthetic
        ? { confirmedFocus: focusFromPriorities(checkin.review), focusCheckinId: checkin.id }
        : {}),
    })
  return (
    <div className="ph-screen">
      <Progress at={2} />
      <div className="ph-rest-head">
        <CountUp to={count} step={STAGGER} />
        <small>checked too</small>
      </div>
      <div className="ph-ledger">
        {[PRIORITY_GROUPS.slice(0, 2), PRIORITY_GROUPS.slice(2)].map((col, c) => (
          <div key={c}>
            {col.map(([group, ids]) => (
              <div key={group}>
                <p className="ph-group">{group}</p>
                <ul>
                  {ids.map((id) => {
                    const top = rank.top.includes(id)
                    const at = order.indexOf(id)
                    return (
                      <li
                        key={id}
                        className={top ? 'is-top' : 'ph-ink'}
                        style={top ? undefined : { '--d': `${0.3 + at * STAGGER}s` }}
                      >
                        <Marks level={rank.levels[id]} className={top ? 'is-top' : ''} />
                        {areaLabel(id)}
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        ))}
      </div>
      <Title headingRef={headingRef} style={{ marginTop: 22, fontSize: 38 }}>
        And {count} more.
      </Title>
      <p className="ph-sub">{restWords(profile, rank.rest.filter((id) => rank.levels[id] >= 2).length)}</p>
      <div className="ink-foot ph-foot">
        <button type="button" className="ink-cta" onClick={() => leave(true)}>
          Continue
        </button>
        <button type="button" className="ink-link" onClick={() => leave(false)}>
          Keep my plan as is
        </button>
      </div>
    </div>
  )
}

function CountUp({ to, step }) {
  const [n, setN] = useState(() => (reducedMotion() ? to : 0))
  useEffect(() => {
    if (n >= to) return undefined
    const timer = setTimeout(() => setN((v) => v + 1), (n === 0 ? 300 : 0) + step * 1000)
    return () => clearTimeout(timer)
  }, [n, to, step])
  return <span className="ph-count-up">+{n}</span>
}
