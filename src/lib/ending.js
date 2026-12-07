// What someone sees between signing their plan and the paywall, picked from
// their own answers: the day they're getting ready for, what they keep
// avoiding, and how it goes once they've started. The words live in
// ending-words.js. Under-18s get their own short version about what they can
// do: nothing about bodies, weight, guilt or being looked at.
import { MONTHS_LONG, addDays, fromKey, shortLabel, toKey } from './date.js'
import { BIG_DAYS, DREAMS, FEARS, MOMENTS, REASONS, WEAR } from './ending-words.js'
import { TRIAL_DAYS, offerPricing } from './onboarding-demo.js'

/* ── The words, parsed once ───────────────────────────────────────── */

const fields = (line) => line.split('|').map((x) => x.trim())
function blocks(text) {
  const out = {}
  let list
  for (const line of text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)) {
    if (line.startsWith('=')) list = out[line.slice(1).trim()] ||= []
    else list.push(line)
  }
  return out
}
const toMoment = (line) => {
  const [answer, scene, hide, them, stop, next, kind, same, beat, free, choice] = fields(
    line.replace(/^\*\s*/, ''),
  )
  return { answer, scene, hide, them, stop, next, kind, same, beat, free, choice }
}
const momentBlocks = blocks(MOMENTS)
const reasonBlocks = blocks(REASONS)
const bigDayBlocks = blocks(BIG_DAYS)
// "None of these" has a moment of its own for each age.
const NONE = Object.fromEntries(
  momentBlocks.none.map((line) => {
    const [band, ...rest] = fields(line)
    return [band, toMoment(['None of these', ...rest].join('|'))]
  }),
)

/* ── Who they are ─────────────────────────────────────────────────── */

export const isAdult = (p) => p.onboardingAgeConfirmed === true && p.ageGroup === '18+'
export const isTeen = (p) => p.ageGroup === '13-17'

/** The age question. Adults then pick their exact age inside the range. */
export const AGE_BANDS = [
  ['under-13', 'Under 13', 'under-13'],
  ['13', '13–17', '13-17'],
  ['18', '18–29', '18+', 18, 29],
  ['30', '30–44', '18+', 30, 44],
  ['45', '45–59', '18+', 45, 59],
  ['60', '60 or over', '18+', 60, 99],
]
export const bandOf = (age) => (age >= 60 ? '60' : age >= 45 ? '45' : age >= 30 ? '30' : '18')
const ageBand = (p) => (p.exactAge ? bandOf(p.exactAge) : p.ageBand || '18')
/** The age range picked on the first age question, if it still applies. */
export const chosenBand = (p) => {
  if (!p.onboardingAgeConfirmed) return null
  if (p.ageGroup !== '18+') return AGE_BANDS.find((b) => b[2] === p.ageGroup)?.[0] || null
  return p.ageBand || null
}
export function ageChoices(p) {
  const [, , , from, to] = AGE_BANDS.find((b) => b[0] === p.ageBand && b[3]) || [0, 0, 0, 18, 99]
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}
const genderKey = (p) => ({ Woman: 'w', Man: 'm' })[p.gender] || 'a'
const GOAL_KEY = {
  'Build muscle': 'muscle',
  'Get stronger': 'strength',
  'Lose weight': 'weight',
  'General fitness': 'fit',
}
const goalKey = (p) => GOAL_KEY[p.goal] || 'fit'

/* ── The day they're getting ready for ────────────────────────────── */

export const TARGET_OPTIONS = [
  ['summer', 'By summer'],
  ['event', 'By a trip or event'],
  ['birthday', 'By my birthday'],
  ['soon', 'As soon as possible'],
]
const SOMETHING_ELSE = ['other', 'Something else', 'the big day']
// id, the answer, and how we say it back.
const EVENTS = {
  13: [
    ['tryouts', 'Tryouts', 'tryouts'],
    ['game', 'A big game', 'the big game'],
    ['prom', 'Prom or a dance', 'the dance'],
    ['trip', 'A school trip', 'the trip'],
    SOMETHING_ELSE,
  ],
  18: [
    ['spring-break', 'Spring break', 'spring break'],
    ['date', 'A big date', 'the date'],
    ['wedding', 'A wedding', 'the wedding'],
    ['graduation', 'Graduation', 'graduation'],
    SOMETHING_ELSE,
  ],
  30: [
    ['my-wedding', 'My wedding', 'your wedding'],
    ['wedding', 'A friend’s wedding', 'the wedding'],
    ['beach', 'A beach trip', 'the trip'],
    ['reunion', 'A reunion', 'the reunion'],
    SOMETHING_ELSE,
  ],
  45: [
    ['kid-wedding', 'My kid’s wedding', 'the wedding'],
    ['trip', 'A big vacation', 'the trip'],
    ['anniversary', 'An anniversary', 'your anniversary'],
    ['reunion', 'A reunion', 'the reunion'],
    SOMETHING_ELSE,
  ],
  60: [
    ['family-wedding', 'A family wedding', 'the wedding'],
    ['trip', 'A big trip', 'the trip'],
    ['anniversary', 'An anniversary', 'your anniversary'],
    ['reunion', 'A family reunion', 'the reunion'],
    SOMETHING_ELSE,
  ],
}
export const eventOptions = (p) => EVENTS[isTeen(p) ? 13 : ageBand(p)]
/** Their event, if it's still one of the answers for their age. */
export const eventOf = (p) => eventOptions(p).find(([id]) => id === p.targetEvent) || null

const cap = (s) => s[0].toUpperCase() + s.slice(1)
const threeMonthsOn = (today) => {
  const d = fromKey(today)
  return MONTHS_LONG[(d.getMonth() + 3) % 12]
}
/** The date they picked, said the ways the ending needs it. */
function targetWords(p, today) {
  const month = threeMonthsOn(today)
  if (p.targetBy === 'event') {
    const [key, , day] = eventOf(p) || SOMETHING_ELSE
    const there = `${/trip|date|spring|anniversary|big day/.test(day) ? 'on' : 'at'} ${day}`
    return {
      key,
      said: `You said by ${day}.`,
      imagine: 'Imagine it’s almost here.',
      coming: `${cap(day)} ${day === 'tryouts' ? 'are' : 'is'} coming either way.`,
      photos: `Who shows up ${there}?`,
      pay: `Be ready for ${day}.`,
      by: `for ${day}`,
    }
  }
  return (
    {
      summer: {
        key: 'summer',
        said: 'You said by summer.',
        imagine: 'Imagine it’s July.',
        coming: 'July is coming either way.',
        photos: 'Who shows up in July?',
        pay: 'Be ready for July.',
        by: 'by summer',
      },
      birthday: {
        key: 'birthday',
        said: 'You said by your birthday.',
        imagine: 'Imagine it’s next week.',
        coming: 'Your birthday is coming either way.',
        photos: 'Who do they see this year?',
        pay: 'Be ready by your birthday.',
        by: 'by your birthday',
      },
    }[p.targetBy] || {
      key: 'soon',
      said: 'You said as soon as possible.',
      imagine: `Imagine it’s ${month}.`,
      coming: `${month} is coming either way.`,
      photos: `Who shows up in ${month}?`,
      pay: 'Don’t wait again.',
      by: null,
    }
  )
}
/** "by summer", "for the wedding", or null. */
export const targetPhrase = (p) =>
  p.targetBy && (p.targetBy !== 'event' || eventOf(p)) ? targetWords(p, '2026-01-01').by : null

/** The big day, in two halves: it stops at `hold` early in setup, and the ending plays the rest. */
export function bigDay(p, today) {
  const block = isTeen(p)
    ? 'teen'
    : `${ageBand(p)} ${['muscle', 'weight'].includes(goalKey(p)) ? 'look' : 'do'}`
  const key = targetWords(p, today).key
  const rows = bigDayBlocks[block].map(fields)
  const g = genderKey(p)
  const say = (text) =>
    text
      .replace('{cover}', { w: 'cover-up', m: 'shirt', a: 'towel' }[g])
      .replace('{outfit}', { w: 'dress', m: 'suit', a: 'outfit' }[g])
      .replace('{parent}', { w: 'mom', m: 'dad', a: 'parent' }[g])
      .replace('{month}', threeMonthsOn(today))
  const [, place, hold, then, land] = (rows.find((r) => r[0] === key) || rows.at(-1)).map(say)
  return { place, hold, then, land }
}

/* ── The questions and the steps ──────────────────────────────────── */

const TEEN_REASONS = [
  ['Looking better', 'Look your best.'],
  ['Playing better', 'Play your best.'],
  ['Having more energy', 'Have energy for everything.'],
  ['Feeling strong', 'Feel strong.'],
  ['Trying something new', 'Start something new.'],
]
// Is the reason mostly about other people seeing them (o), being with people (f), or themselves (s)?
const SEEN =
  /look stronger|t-shirt|people to notice|want to look strong|prove|in photos|good going out|look good in clothes|attractive|the photos|look old|look frail/
const WITH = /keep up|kids/
const reasonKind = (text) => (WITH.test(text) ? 'f' : SEEN.test(text) ? 'o' : 's')
/** [answer, the line on the paywall] × 4. */
export function reasonOptions(p) {
  if (isTeen(p)) return TEEN_REASONS
  const lines = reasonBlocks[`${ageBand(p)} ${goalKey(p)}`]
  const own = lines.find((l) => l.startsWith(`${genderKey(p)}:`))
  const shared = lines.filter((l) => !/^[wm]:/.test(l))
  return [own ? own.slice(2) : shared[0], ...shared.slice(1)].map(fields)
}
/** Four moments for "What do you keep avoiding?". The last is "None of these". */
export function avoidOptions(p) {
  const band = ageBand(p)
  const g = genderKey(p)
  const find = (who) => momentBlocks[`${who} ${band} ${goalKey(p)}`] || []
  let lines = find(g)
  if (g === 'a')
    lines = [
      ...find('w').filter((l) => l.startsWith('*')),
      ...find('m').filter((l) => l.startsWith('*')),
      ...find('a'),
    ]
  const list = lines.map(toMoment).filter((m, i, all) => all.findIndex((x) => x.answer === m.answer) === i)
  return [...list.slice(0, 3), NONE[band]]
}
export const NONE_INDEX = 3
/** "None of these" can't be picked with anything else. */
export function toggleAvoid(picks, i) {
  if (picks.includes(i)) return picks.filter((x) => x !== i)
  return i === NONE_INDEX ? [i] : [...picks.filter((x) => x !== NONE_INDEX), i].sort()
}
const ME = ['me', 'Just me']
const HEALTH = ['health', 'My health']
const WHO = {
  13: [['team', 'My team'], ['friends', 'My friends'], ['family', 'My family'], ME],
  18: [['crush', 'Someone I like'], ['ex', 'My ex'], ['friends', 'My friends'], ME],
  30: [['partner', 'My partner'], ['new', 'Someone new'], ['ex', 'My ex'], ['kids', 'My kids'], ME],
  45: [['partner', 'My partner'], ['friends', 'My friends'], ['kids', 'My kids'], HEALTH, ME],
  60: [['partner', 'My partner'], ['friends', 'My friends'], ['grandkids', 'My grandkids'], HEALTH, ME],
}
/** Who they're doing it for. The answers depend on their age. */
export const whoOptions = (p) => WHO[isTeen(p) ? 13 : ageBand(p)]
// Teens can pick more than one; the first one they picked tells the story.
const first = (v) => (Array.isArray(v) ? v[0] : v)
const whoOf = (p) => whoOptions(p).find(([id]) => id === first(p.story?.who))?.[0] || 'me'
/** Teens: what they’d love to wear. The last is “Anything I want”. */
export const wearOptions = (p) => [...WEAR[genderKey(p)], WEAR.any]
export const LONG_OPTIONS = [
  ['new', 'This is new'],
  ['months', 'A few months'],
  ['year', 'About a year'],
  ['years', 'Longer than that'],
]

/** Every step the ending can have. Which ones someone gets follows their answers. */
export const ENDING_STEPS = [
  'end-why',
  'end-who',
  'end-wear',
  'end-wear-dream',
  'end-hide',
  'end-fear',
  'end-heard',
  'end-long',
  'end-fresh',
  'end-miss',
  'end-because',
  'end-cost',
  'end-instead',
  'end-pain',
  'end-seen',
  'end-worse',
  'end-free',
  'end-dream',
  'end-feel',
  'end-day',
  'end-them',
  'end-photos',
  'end-regret',
]
export function endingSteps(p) {
  if (isTeen(p))
    return ['end-why', 'end-who', 'end-wear', 'end-wear-dream', 'end-day', 'end-them', 'end-feel']
  if (p.ageGroup === 'under-13') return []
  const missed = p.story?.long !== 'new'
  return ENDING_STEPS.filter(
    (s) =>
      !s.startsWith('end-wear') &&
      (s === 'end-fresh'
        ? !missed
        : ['end-miss', 'end-because', 'end-cost', 'end-instead'].includes(s)
          ? missed
          : true),
  )
}

/* ── What each screen says ────────────────────────────────────────── */

const GOAL_ASK = {
  muscle: 'build muscle',
  strength: 'get stronger',
  weight: 'lose weight',
  fit: 'get fitter',
}
/** "When do you want it by?", in the words of their goal. */
export const targetQuestion = (p) =>
  ({
    muscle: 'When do you want to have that body?',
    strength: 'When do you want to be stronger?',
    weight: 'When do you want it off by?',
    fit: 'When do you want to feel fit?',
  })[isTeen(p) && goalKey(p) === 'muscle' ? 'strength' : goalKey(p)]

// Who they're doing it for tells us what they're really after.
function heard(who, goal, young) {
  const look = goal === 'muscle' || goal === 'weight'
  return {
    crush: 'you want them to finally notice you.',
    ex: 'you want them to see what they lost.',
    new: 'you want to feel wanted.',
    partner: look ? 'you want them to look at you like they used to.' : 'you want to do it all together.',
    friends: look
      ? young
        ? 'you’re tired of feeling like the odd one out.'
        : 'you want them to say “wow.”'
      : 'you’re tired of being left behind.',
    kids: 'you don’t want to watch from the side.',
    grandkids: 'you don’t want to watch from the side.',
    health: 'you want more good years.',
    me: look ? 'you want to like who you see.' : 'you want to prove you can.',
  }[who]
}
/** What they told us they avoid, in one sentence: "being in photos and short sleeves". */
function avoided(picked) {
  const list = picked
    .filter((m) => m.kind !== 'n')
    .map((m) =>
      (m.answer[0].toLowerCase() + m.answer.slice(1))
        .replace(/\bmy\b/g, 'your')
        .replace(/\bmyself\b/g, 'yourself'),
    )
  if (!list.length) return 'You keep putting it off.'
  return `You keep avoiding ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]}.`
}
/** The person they're doing it for walks into the big day. */
function theirScene(p, who, goal) {
  if (isTeen(p))
    return {
      team: ['Then your whole team runs at you.', 'Everyone’s jumping on everyone.', 'You did it together.'],
      friends: [
        'Then your best friend grabs your arm.',
        'You’re both laughing too hard to talk.',
        'You’ll never forget this.',
      ],
      family: ['Then you see your family.', 'They’re waving like crazy.', 'They’re so proud of you.'],
      me: ['Later, it’s just you.', 'You think about where you started.', 'You did that.'],
    }[who]
  // The day already has the two of them in it.
  const together = p.targetBy === 'event' && ['date', 'my-wedding', 'anniversary'].includes(eventOf(p)?.[0])
  if (together && ['crush', 'partner', 'new'].includes(who))
    return [
      'Later, it’s just the two of you.',
      'They still can’t take their eyes off you.',
      '“How did I get so lucky?”',
    ]
  const look = goal === 'muscle' || goal === 'weight'
  const older = ['45', '60'].includes(ageBand(p))
  return {
    crush: [
      'Then you see them. The one you like.',
      'They’ve been looking at you this whole time.',
      'They walk over first.',
    ],
    ex: ['Then you see your ex.', 'They’re staring. They start to say something.', 'You keep walking.'],
    new: [
      'Then you catch someone’s eye.',
      'They look away, smile, and look back.',
      '“Can I get your number?”',
    ],
    partner: [
      'Then you see your partner.',
      'They’re looking at you like it’s the first time.',
      'They can’t stop smiling.',
    ],
    friends: look
      ? [
          'The next day, you see your friends.',
          older ? 'They take a step back, just to look at you.' : 'They all start talking at once.',
          '“Okay. Tell us everything.”',
        ]
      : [
          'The next day, you’re out with your friends.',
          'They’re out of breath. You’re not.',
          '“Wait for us!”',
        ],
    kids: older
      ? [
          'Then you see your kids.',
          'They look at you, then at each other, and they smile.',
          'They’re proud of you.',
        ]
      : ['Then a little hand grabs yours.', '“Again! Again!”', 'You don’t say “later.”'],
    grandkids: ['Then a little hand grabs yours.', '“Can we do it again?”', 'You’re not even tired.'],
    health: [
      'A week later, you’re at your checkup.',
      'Your doctor looks at the screen, then smiles at you.',
      '“Whatever you’re doing, keep going.”',
    ],
    me: look
      ? [
          'Later, you’re home. It’s just you.',
          'You pass the mirror. This time, you don’t look away.',
          'You did this.',
        ]
      : [
          'Later, you’re home. It’s just you.',
          'You used to be wiped out by now. You feel amazing.',
          'You did this.',
        ],
  }[who]
}

// Each is [the quiet line, the one that has to land].
const BECAUSE = {
  18: ['You missed every one of them because you were', 'too lazy to start.'],
  30: ['You missed every one of them because', 'everything else came first.'],
  45: ['You missed every one of them because', 'you kept putting yourself last.'],
  60: ['You missed every one of them because', 'it never felt like the right time.'],
}
const COST = {
  body: ['By now, you could have had', 'your dream body.'],
  shape: ['By now, you could have been in', 'the best shape of your life.'],
  look: ['By now, you could have looked', 'better than you have in years.'],
  feel: ['By now, you could have felt', 'better than you have in years.'],
  strong: ['By now, you could have been', 'stronger than you’ve been in years.'],
  seen: ['By now, you could have already', 'seen the difference.'],
  felt: ['By now, you could have already', 'felt the difference.'],
}
const FEEL = {
  lookO: ['Everyone’s looking at you again.', 'Let them.'],
  lookS: ['Everyone’s looking at you again.', 'You don’t even notice.'],
  oldO: ['And they all see it.', 'You’ve still got it.'],
  oldS: ['And when you look in the mirror,', 'you like who you see.'],
  with: ['And this time,', 'you don’t miss it.'],
  self: ['And the best part?', 'You did it yourself.'],
  like: ['And when you look in the mirror,', 'you like who you see.'],
  out: ['And for once,', 'you’re not hiding.'],
  done: ['And the best part?', 'You actually did it.'],
}
const INSTEAD = {
  18: ['doomscrolled,', 'sat around,'],
  30: ['doomscrolled,', 'watched shows,'],
  45: ['watched TV,', 'sat around,'],
  60: ['watched TV,', 'stayed in,'],
}
const MISSED = {
  months: ['Three months, three times a week. That’s', 39],
  year: ['A year, three times a week. That’s', 156],
  years: ['Three years, three times a week. That’s', 468],
}
const ABOUT = { o: 1, q: 1, f: 1, p: -1, s: -1 }

/**
 * The whole ending for one person: for each step, the quiet lines (`say`), the
 * line that has to land (`big`) and what the button asks.
 */
export function endingStory(p, today) {
  const target = targetWords(p, today)
  const day = bigDay(p, today)
  const reasons = reasonOptions(p)
  const why = reasons[first(p.story?.why)] || reasons[0]
  const dayScene = { say: ['Remember this?', `${day.place} ${day.hold}`, day.then], big: day.land }
  const who = whoOf(p)
  const [see, react, then] = theirScene(p, who, goalKey(p))
  const themScene = { say: [see, react], big: then }
  if (isTeen(p))
    return {
      'end-why': {
        lead: 'None of this gets shared.',
        title: 'What are you most excited about?',
        options: reasons,
      },
      'end-who': { title: 'Who are you doing it for?' },
      'end-wear': {
        title: 'What would you love to wear?',
        options: wearOptions(p).map(([answer]) => answer),
      },
      'end-wear-dream': (([, scene, beat, land]) => ({ say: ['Picture it.', scene, beat], big: land }))(
        wearOptions(p)[p.story?.wear] || wearOptions(p)[0],
      ),
      'end-day': dayScene,
      'end-them': themScene,
      'end-feel': { say: ['That’s one day.'], big: 'Imagine the whole year.' },
      pay: { title: target.key === 'soon' ? 'Start today.' : target.pay, line: why[1] },
    }

  const band = ageBand(p)
  const young = band === '18' || band === '30'
  const goal = goalKey(p)
  const g = genderKey(p)
  const all = avoidOptions(p)
  const picked = (p.story?.hide?.length ? p.story.hide : [0]).map((i) => all[i]).filter(Boolean)
  // Is this mostly about other people, or mostly about them? Who it’s for counts most.
  const reason = reasonKind(why[0])
  const points =
    picked.reduce(
      (n, m) => n + (ABOUT[m.kind] || 0),
      (reason === 's' ? -1 : 1) + (who === 'me' || who === 'health' ? -2 : 2),
    ) + 0.5
  const others = points > 0
  // Tell the story of the thing they picked that fits that best.
  const main = picked.find((m) => 'oqf'.includes(m.kind) === others) || picked[0]
  const { kind } = main
  const watched = kind === 'o' || kind === 'p'
  const because = BECAUSE[band]
  const long = p.story?.long || 'year'
  const cost =
    COST[
      long === 'months'
        ? goal === 'fit' || goal === 'strength'
          ? 'felt'
          : 'seen'
        : young
          ? goal === 'fit'
            ? 'shape'
            : 'body'
          : { fit: 'feel', strength: 'strong' }[goal] || 'look'
    ]
  const feel =
    FEEL[
      kind === 'n'
        ? 'done'
        : kind === 'f'
          ? 'with'
          : kind === 'q'
            ? 'out'
            : watched
              ? (young ? 'look' : 'old') + (others ? 'O' : 'S')
              : goal === 'strength'
                ? 'self'
                : 'like'
    ]
  const stops = (picked.length > 1 ? picked.map((m) => m.stop) : [main.stop, main.next]).slice(0, 3)
  const last = stops.at(-1)
  const worse = !others
    ? 'You stop feeling like yourself.'
    : !young || (/them|outside/.test(last) && kind === 'f')
      ? 'They stop asking.'
      : /out|showing|yes|part|beach|swim|trip|meeting|dat|text|friends/.test(last)
        ? 'They stop inviting you.'
        : 'Nobody’s surprised.'
  const [missLine, missCount] = MISSED[long] || MISSED.year
  return {
    'end-why': { title: `Why do you want to ${GOAL_ASK[goal]}?`, options: reasons },
    'end-who': { title: 'Who is it for?' },
    'end-hide': { options: all.map((m) => m.answer) },
    'end-fear': (([fear, kind]) => ({
      say: [
        `Imagine ${fear}.`,
        kind === 'l' ? 'Like everyone’s looking at you.' : 'Like everyone’s watching.',
      ],
      big: 'You know that feeling.',
    }))(FEARS[`${goal}|${main.answer}`] || FEARS[main.answer] || FEARS[goal]),
    'end-heard': {
      say: [`You’re ${p.exactAge || 'ready'}. ${avoided(picked)}`, 'And deep down,'],
      big: heard(who, goal, young),
    },
    'end-long': { title: `How long have you been saying you’ll ${GOAL_ASK[goal]}?` },
    'end-fresh': { say: ['Good. Plenty of people put it off for years.'], big: 'Don’t be one of them.' },
    'end-miss': { say: [missLine], count: missCount },
    'end-because': { say: [because[0]], big: because[1] },
    'end-cost': { say: [cost[0]], big: cost[1] },
    'end-instead': { say: ['Instead, you'], list: [...INSTEAD[band], 'and said “tomorrow.”'] },
    'end-pain': { say: [`${target.said} ${target.imagine}`, main.scene], big: main.hide },
    'end-seen': others
      ? {
          say: [
            kind === 'f' || kind === 'q'
              ? 'And then it hits you.'
              : watched && who === 'crush'
                ? 'The one you like is right there.'
                : watched && young
                  ? 'You can feel everyone looking.'
                  : 'You hope nobody noticed.',
          ],
          big: main.them,
        }
      : { say: [main.them, 'You tell yourself it’s fine.'], big: 'You know it isn’t.' },
    'end-worse': { say: ['It only gets worse.'], steps: stops, big: worse },
    'end-free': { say: ['Now imagine you started tonight.', main.beat], big: main.free },
    'end-dream': {
      say: [
        g === 'w' ? 'Picture your dream body.' : 'Picture the body you want.',
        DREAMS[`${g} ${goal}${young ? '' : ' older'}`] || DREAMS[`${g} ${goal}`],
      ],
      big: target.key === 'soon' ? 'That’s you, sooner than you think.' : `That’s you ${target.by}.`,
    },
    'end-feel': { say: [feel[0]], big: feel[1] },
    'end-day': dayScene,
    'end-them': themScene,
    'end-photos': { big: target.photos },
    'end-regret': { say: ['Nobody looks back and wishes they’d'], big: 'scrolled more.', cta: 'I’m in' },
    pay: { title: target.pay, line: why[1] },
    leave: { say: [target.coming], big: main.choice },
  }
}

/** When money moves, for each plan. */
export function payTimeline(plan, today) {
  const { year, month } = offerPricing()
  if (plan === 'year')
    return [
      ['Today', 'You pay $0'],
      [shortLabel(addDays(today, TRIAL_DAYS - 2)), 'We remind you it’s ending'],
      [shortLabel(addDays(today, TRIAL_DAYS)), `${year.price}, unless you cancel`],
    ]
  const next = fromKey(today)
  const at = next.getDate()
  next.setDate(1)
  next.setMonth(next.getMonth() + 1)
  next.setDate(Math.min(at, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()))
  return [
    ['Today', `You pay ${month.price}`],
    [shortLabel(toKey(next)), `${month.price}, then every month`],
    ['Any time', 'Cancel and it stops'],
  ]
}
