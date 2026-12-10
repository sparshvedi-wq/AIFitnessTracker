import { addDays, fromKey, shortLabel, toKey } from './date.js'
import { isAdult, isTeen } from './ai-privacy.js'
import { TRIAL_DAYS, offerPricing } from './onboarding-demo.js'
import { SPORTS } from './sports.js'
import { BARRIERS, GOALS, PREVIOUS_WEAR, WEAR, WEAR_DREAM, WEAR_FEAR, WEAR_FEMININE, WEAR_MASCULINE, WEAR_NEUTRAL } from './ending-words.js'

export { isAdult, isTeen }
export const STORY_VERSION = 2

export const AGE_BANDS = [
  ['under-13', 'Under 13', 'under-13'],
  ['13', '13–17', '13-17'],
  ['18', '18–29', '18+', 18, 29],
  ['30', '30–44', '18+', 30, 44],
  ['45', '45–59', '18+', 45, 59],
  ['60', '60 or over', '18+', 60, 120],
]
export const bandOf = (age) => (age >= 60 ? '60' : age >= 45 ? '45' : age >= 30 ? '30' : '18')
const ageBand = (p) => (p.exactAge ? bandOf(p.exactAge) : p.ageBand || '18')
export const chosenBand = (p) => {
  if (!p.onboardingAgeConfirmed) return null
  if (p.ageGroup !== '18+') return AGE_BANDS.find((b) => b[2] === p.ageGroup)?.[0] || null
  return p.ageBand || null
}
export function ageChoices(p) {
  const [, , , from, to] = AGE_BANDS.find((b) => b[0] === p.ageBand && b[3]) || [0, 0, 0, 18, 120]
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}

export const TARGET_OPTIONS = [
  ['summer', 'By summer'],
  ['event', 'By a trip or event'],
  ['birthday', 'By my birthday'],
  ['soon', 'As soon as possible'],

]
const SOMETHING_ELSE = ['other', 'Something else', 'the event you have in mind']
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
export const eventOptions = (p) => EVENTS[isTeen(p) ? 13 : ageBand(p)] || EVENTS[18]
export const eventOf = (p) => eventOptions(p).find(([id]) => id === p.targetEvent) || null

export function targetPhrase(p) {
  if (p.targetBy === 'event' && eventOf(p)) return 'for ' + eventOf(p)[2]
  return { summer: 'by summer', birthday: 'by your birthday' }[p.targetBy] || null
}

export const targetQuestion = () => 'Got a date in mind?'

/** Whole weeks from today to the first day of the coming summer (June 21). */
export function weeksToSummer(today) {
  const now = fromKey(today)
  let summer = new Date(now.getFullYear(), 5, 21)
  if (now >= summer) summer = new Date(now.getFullYear() + 1, 5, 21)
  return Math.max(1, Math.round((summer - now) / (7 * 86400000)))
}
/**
 * The first imagine: name the day once and count the weeks to it. Only summer
 * has a date we know, so only summer gets a number.
 */
export function targetMoment(p, today) {
  const event = p.targetBy === 'event' ? eventOf(p) : null
  if (p.targetBy === 'summer') {
    const weeks = weeksToSummer(today)
    return { name: 'Summer', line: weeks + (weeks === 1 ? ' week' : ' weeks') + ' of training', weeks }
  }
  if (event && event[0] !== 'other') return { name: event[1], line: 'Every week until then counts.', weeks: 0 }
  if (p.targetBy === 'birthday') return { name: 'Your birthday', line: 'Every week until then counts.', weeks: 0 }
  if (event) return { name: 'The big day', line: 'Every week until then counts.', weeks: 0 }
  return { name: 'Week one', line: 'It starts now.', weeks: 0 }
}

function sportNames(p) {
  return (p.sports || []).map((id) => SPORTS.find((sport) => sport.id === id)?.name.split(' / ')[0]).filter(Boolean)
}
const wordList = (items) => {
  if (items.length < 2) return items[0] || ''
  return items.slice(0, -1).join(', ') + ' and ' + items.at(-1)
}
const sportInSentence = (p) => wordList(sportNames(p)).toLowerCase().replace('american', 'American')
const placeForScene = (p) => ({ home: 'at home', gym: 'at the gym', 'on-the-go': 'wherever you are' })[p.location] || 'at your usual training spot'

const firstMove = (p) => ({ now: ' for today', later: ' for later today' })[p.firstSession] || ''

export function sportMoment(p) {
  const goal = GOALS[p.goal] || GOALS['General fitness']
  const sport = sportInSentence(p) || 'your sport'
  const lead = goal.sport
  const where = placeForScene(p)
  const short = !p.flexibleTime && p.minutes > 0 && p.minutes <= 20
  const session = (short ? 'Short sessions ' : 'Training ') + where
  const line = {
    sport: 'Keep ' + sport + ' first. ' + session + ' can fit around it.',
    goal: 'Make room for ' + goal.practice + ', alongside ' + sport + '.',
    balanced: session + ', with room for ' + sport + '.',
  }[p.sportPriority || 'balanced']
  return { lead, line }
}

/** First set the scene. The ending returns to the same place and shows a recognizable next step. */
export function bigDay(p) {
  const goal = GOALS[p.goal] || GOALS['General fitness']
  const event = p.targetBy === 'event' ? eventOf(p) : null
  const sport = sportInSentence(p)
  const activity = {
    tryouts: 'Your name gets called for the next drill.',
    game: 'Warm-ups are starting and you’re getting ready to step in.',
    prom: 'The music starts and you head onto the floor.',
    trip: 'Everyone is getting ready to head out.',
    'spring-break': 'You’re out in the sun with your friends.',
    date: 'You walk in and they look up.',
    wedding: 'The music starts and you head onto the floor.',
    'my-wedding': 'You walk in and everyone turns.',
    'kid-wedding': 'The music starts and you head onto the floor.',
    'family-wedding': 'The music starts and you head onto the floor.',
    graduation: 'Your name gets called and you walk up.',
    beach: 'You’re out in the sun, not thinking twice.',
    reunion: 'Old friends wave you over.',
    anniversary: 'You’re out together, just the two of you.',
  }[event?.[0]]
  const place = event
    ? 'Picture ' + event[2] + '.'
    : {
        summer: 'Picture a day this summer.',
        birthday: 'Picture your birthday.',
      }[p.targetBy] || 'Picture an ordinary day.'
  const hold = activity || (!event && sport && p.sportPriority !== 'goal'
    ? 'You show up for ' + sport + ' ready to go.'
    : goal.scene)
  return { place, hold }
}

const TEEN_REASONS = [
  ['Feeling confident', 'Confidence, one session at a time.'],
  ['Playing better', 'Bring it to your sport.'],
  ['Having more energy', 'Energy for what you enjoy.'],
  ['Feeling strong', 'Feel strong.'],
  ['Trying something new', 'Find what you enjoy.'],
]
export const reasonOptions = (p) => isTeen(p) ? TEEN_REASONS : (GOALS[p.goal] || GOALS['General fitness']).reasons

export const NONE_INDEX = BARRIERS.length - 1
export const avoidOptions = () => BARRIERS
export function toggleAvoid(picks, i) {
  if (picks.includes(i)) return picks.filter((x) => x !== i)
  return i === NONE_INDEX ? [i] : [...picks.filter((x) => x !== NONE_INDEX), i]
}

const ME = ['me', 'For myself']
const WHO = {
  13: [['team', 'My team'], ['friends', 'My friends'], ['family', 'My family'], ME],
  18: [['partner', 'My partner'], ['friends', 'My friends'], ['family', 'My family'], ME],
  30: [['partner', 'My partner'], ['friends', 'My friends'], ['kids', 'My kids'], ME],
  45: [['partner', 'My partner'], ['friends', 'My friends'], ['kids', 'My kids'], ['health', 'My health'], ME],
  60: [['partner', 'My partner'], ['friends', 'My friends'], ['grandkids', 'My grandkids'], ['health', 'My health'], ME],
}
export const whoOptions = (p) => WHO[isTeen(p) ? 13 : ageBand(p)] || WHO[18]
export function wearOptions(p = {}) {
  const saved = values(p.story?.wear)
  const style = { Woman: WEAR_FEMININE, Man: WEAR_MASCULINE }[p.gender] || WEAR_NEUTRAL
  const choices = style.map((choice) => choice[0] === 'swim' && p.gender === 'Woman' && isTeen(p)
    ? ['swim', 'A swimsuit', 'a swimsuit you like']
    : choice)
  return [...choices, ...WEAR, ...PREVIOUS_WEAR.filter(([id]) => saved.includes(id))]
}
export const LONG_OPTIONS = [
  ['new', 'This is new'],
  ['months', 'A few months'],
  ['year', 'About a year'],
  ['years', 'Longer than that'],
]

export const ENDING_STEPS = [
  'end-why', 'end-who', 'end-hide', 'end-long', 'end-heard', 'end-wear', 'end-wear-fear',
  'end-wear-dream', 'end-capsule', 'end-day', 'end-them', 'end-feel', 'end-regret',
]
const ADULT_ONLY = ['end-hide', 'end-long', 'end-heard', 'end-wear-fear', 'end-capsule', 'end-regret']
const WEAR_STEPS = ['end-wear', 'end-wear-fear', 'end-wear-dream']
/** The photos they locked away before the paywall, if they did. */
export const capsuleDate = (p) => (isAdult(p) && p.photoCapsule?.photos?.length && p.photoCapsule.opensOn) || null
/** Which imagine scenes land for each age: what you wear for under 30s, the day for 30 and over. */
export function imagineStyle(p) {
  if (isTeen(p)) return 'wear'
  return { 18: 'wear', 30: 'both', 45: 'day', 60: 'day' }[ageBand(p)] || 'wear'
}
export function endingSteps(p) {
  if (p.ageGroup === 'under-13') return []
  const style = imagineStyle(p)
  return ENDING_STEPS.filter((step) => {
    if (isTeen(p) && ADULT_ONLY.includes(step)) return false
    if (style === 'day' && WEAR_STEPS.includes(step)) return false
    if (style === 'wear' && step === 'end-day') return false
    if (step === 'end-capsule') return Boolean(capsuleDate(p))
    return true
  })
}

const values = (answer) => Array.isArray(answer) ? answer : answer == null ? [] : [answer]
const PEOPLE = {
  team: 'your team', friends: 'your friends', family: 'your family', partner: 'your partner',
  kids: 'your kids', grandkids: 'your grandkids',
}
// Take "are" even alone: "Your friends are right there with you."
const PLURAL_PEOPLE = new Set(['friends', 'kids', 'grandkids'])
const OPENING = {
  lift: 'You want to know what to do when you get there.',
  time: 'It has to work on the days when time is short.',
  places: 'It has to follow you when your training spot changes.',
  consistency: 'You want a way to pick up again after a busy week.',
}
// The paywall, in plain words: the result they came for. Most people are here
// to look better; a sport only leads when they said it comes first. Under-18s
// get what they'd wear and how they'll feel, never their body.
const PAY_OUTFIT = {
  crop: ['That crop top', 'it'],
  leggings: ['That pair of leggings', 'them'],
  swim: ['That bikini', 'it'],
  swimsuit: ['That swimsuit', 'it'],
  compression: ['That compression shirt', 'it'],
  tee: ['That favorite T-shirt', 'it'],
  swimwear: ['That swimwear', 'it'],
  everyday: ['That outfit you love', 'it'],
  occasion: ['That outfit for the big day', 'it'],
  training: ['Those workout clothes', 'them'],
  team: ['That team kit', 'it'],
}
// Crop tops and bikinis speak to the youngest adults; from 25 the mirror does.
const YOUNG_OUTFITS = ['crop', 'leggings', 'swim']
const PAY_LINE = 'Tally helps you reach your goals faster, and its workouts are planned around you. Nobody looks back and wishes they hadn’t started working out.'
const RESULT = {
  'Build muscle': 'Build the muscle you came for.',
  'Get stronger': 'Build the strength you came for.',
}
// What the next outing in each sport is called. A race needs no sport name.
const SPORT_EVENT = {
  running: 'race', swimming: 'race', cycling: 'ride', golf: 'round', combat: 'fight',
  tennis: 'match', badminton: 'match', pickleball: 'match', volleyball: 'match', cricket: 'match',
}
function nextOuting(p) {
  const id = p.sports[0]
  const event = SPORT_EVENT[id] || 'game'
  const name = sportNames(p)[0]?.toLowerCase()
  return 'Imagine your next ' + (['game', 'match'].includes(event) && name ? name + ' ' : '') + event + '.'
}
export function paywallPitch(p, outfit) {
  if (p.sports?.length && p.sportPriority === 'sport') return { card: nextOuting(p), title: 'And you play your best.', line: PAY_LINE }
  if (isTeen(p)) {
    if (p.gender === 'Man') return { card: 'Imagine showing your friends the new you.', title: 'And you feel unstoppable.', line: PAY_LINE }
    const [card, them] = PAY_OUTFIT[outfit === 'swim' ? 'swimsuit' : outfit] || PAY_OUTFIT.everyday
    return { card, title: 'Feel amazing in ' + them + '.', line: PAY_LINE + ' Trust me, you won’t regret it.' }
  }
  const title = (p.gender === 'Man' && RESULT[p.goal]) || (p.goal === 'Get stronger' ? RESULT['Get stronger'] : 'Get the look you came for.')
  if (p.gender === 'Man') return { card: 'Imagine the first time someone notices.', title, line: PAY_LINE }
  const young = p.gender === 'Woman' && Number(p.exactAge) < 25 && YOUNG_OUTFITS.includes(outfit)
  return { card: young ? PAY_OUTFIT[outfit][0] : 'Imagine loving what you see in the mirror.', title, line: PAY_LINE }
}

const PRIOR_TRY = {
  random: 'You’ve tried picking workouts as you go.',
  videos: 'You’ve tried following workouts online.',
  friend: 'You’ve tried a routine from a friend.',
  app: 'You’ve already given another app a try.',
  classes: 'You’ve tried taking classes.',
  none: 'You said you haven’t tried a workout plan yet.',
}

export function endingStory(p, { name = '' } = {}) {
  const goal = GOALS[p.goal] || GOALS['General fitness']
  const reasons = reasonOptions(p)
  const story = p.story || {}
  const selectedMotives = values(story.why).filter((i) => reasons[i])
  // A multi-pick adds context. The explicit goal and sport priority carry more weight.
  const sportWeight = p.sports?.length ? (p.sportPriority === 'sport' ? 4 : 2) : 0
  const motiveWeights = [
    0, sportWeight,
    p.goal === 'General fitness' ? 3 : 0,
    ['Get stronger', 'Build muscle'].includes(p.goal) ? 3 : 0,
    p.experience === 'Starting out' ? 1 : 0,
  ]
  const mainMotivation = isTeen(p)
    ? selectedMotives.reduce((best, i) => best == null || motiveWeights[i] > motiveWeights[best] ? i : best, null)
    : selectedMotives[0]
  const why = reasons[mainMotivation]
  const who = values(story.who).filter((id) => whoOptions(p).some(([option]) => option === id))
  const outfits = wearOptions(p)
  const selectedOutfits = values(story.wear).map((id) => outfits.find(([key]) => key === id)).filter(Boolean)
  // The first thing they picked to wear sets the scene; the rest stay unsaid.
  const outfit = selectedOutfits[0]?.[0]
  const dream = WEAR_DREAM[outfit === 'swim' && isTeen(p) ? 'swimsuit' : outfit] || WEAR_DREAM.everyday
  const fear = WEAR_FEAR[outfit] || WEAR_FEAR.everyday
  const capsuleOpens = capsuleDate(p)
  const capsuleMonth = capsuleOpens ? fromKey(capsuleOpens).toLocaleDateString('en-US', { month: 'long' }) : ''
  const selectedBarriers = values(story.hide).filter((i) => BARRIERS[i]?.reflection)
  const matchingBarrier = { time: 1, places: 1, consistency: 1, lift: 2 }[p.onboardingReason]
  const barrier = BARRIERS[selectedBarriers.includes(matchingBarrier) ? matchingBarrier : selectedBarriers[0]]?.reflection
  const past = values(p.triedBefore).map((id) => PRIOR_TRY[id]).filter(Boolean)
  const day = bigDay(p)
  const firstName = name.trim().split(/\s+/)[0]?.slice(0, 24)
  const milestone = targetPhrase(p)
  const people = who.map((id) => PEOPLE[id]).filter(Boolean)
  const peoplePlural = people.length > 1 || who.some((id) => PLURAL_PEOPLE.has(id))
  const ownReason = who.includes('me')
    ? 'You’re proud of yourself.'
    : who.includes('health') ? 'You chose this for your health.' : null
  const teen = isTeen(p)
  const concise = isAdult(p) && ['45', '60'].includes(ageBand(p))
  const duration = {
    new: ['It’s new.', 'Let today be day one.'],
    months: ['A few months now.', 'Make it part of your life.'],
    year: ['About a year now.', 'You can start today.'],
    years: ['Years now.', 'Today can be day one.'],
  }[story.long]
  const audience = wordList(people)

  return {
    'end-why': { title: teen ? 'What are you most excited about?' : 'Why does this goal matter to you?', options: reasons },
    'end-who': { title: 'Who are you doing it for?' },
    'end-hide': { title: 'What’s been getting in the way?', options: BARRIERS.map(({ answer }) => answer) },
    'end-long': { title: 'How long has this goal been on your mind?' },
    'end-heard': {
      say: [duration?.[0] || barrier || OPENING[p.onboardingReason] || past[0], !concise && duration && barrier].filter(Boolean),
      big: duration?.[1] || goal.pay,
    },
    'end-wear': { title: p.gender === 'Man' ? 'What would feeling more confident look like?' : 'What would you love to wear with confidence?' },
    'end-wear-fear': {
      say: [fear, 'Like everyone’s looking.'],
      big: 'You know that feeling.',
    },
    'end-wear-dream': {
      say: teen ? [dream[0]] : [dream[0], dream[1]],
      big: teen ? 'You feel unstoppable.' : 'You look the way you’ve always wanted to.',
    },
    'end-capsule': {
      say: ['Picture opening your time capsule in ' + capsuleMonth + '.', 'Today’s photos, next to you.'],
      big: 'You won’t believe it’s you.',
    },
    'end-day': {
      say: [milestone ? day.place : 'The day comes.', milestone ? day.hold : null].filter(Boolean),
      big: 'You’re ready for it.',
    },
    'end-them': {
      // About the people, never "share it": right after the outfit scene that reads as sharing the outfit.
      // No made-up scene about them either; their initial sits beside whoever they chose.
      say: [audience ? audience[0].toUpperCase() + audience.slice(1) + (peoplePlural ? ' are' : ' is') + ' right there with you.' : ownReason || 'You’re glad you started.'],
      big: firstName ? 'This one’s yours, ' + firstName + '.' : 'This one’s yours.',
      initial: firstName ? firstName[0].toUpperCase() : '',
      people: people.map((who) => who[0].toUpperCase() + who.slice(1)),
    },
    'end-feel': {
      say: concise ? [] : ['Hold on to that.'],
      big: why?.[1] || goal.pay,
    },
    'end-regret': {
      say: ['Your first session is ready' + firstMove(p) + '.'],
      big: 'Find out what you can do.',
      cta: 'See my options',
    },
    pay: paywallPitch(p, outfit),
  }
}

/** When money moves, for each plan. */
export function payTimeline(plan, today) {
  const { year, month } = offerPricing()
  if (plan === 'year')
    return [
      ['Today', 'You pay $0'],
      [shortLabel(addDays(today, TRIAL_DAYS - 2)), 'Two days left in your free week'],
      [shortLabel(addDays(today, TRIAL_DAYS)), year.price + ' a year, unless you cancel'],
    ]
  const next = fromKey(today)
  const at = next.getDate()
  next.setDate(1)
  next.setMonth(next.getMonth() + 1)
  next.setDate(Math.min(at, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()))
  return [
    ['Today', 'You pay ' + month.price],
    [shortLabel(toKey(next)), month.price + ', then every month'],
    ['Any time', 'Cancel and it stops'],
  ]
}
