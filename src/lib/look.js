// How the app looks for one person: a color and a lettering style. Both follow
// their setup answers until they pick their own in Your look. The colors are in
// look.css, one block per id here.
import { bandOf } from './ending.js'

export const LOOK_COLORS = [
  ['cobalt', 'Cobalt', '#1d3fd1'],
  ['tally', 'Tally blue', '#2747b0'],
  ['steel', 'Steel', '#1f4a8c'],
  ['sea', 'Deep sea', '#1f4562'],
  ['forest', 'Forest', '#1f5a41'],
  ['violet', 'Violet', '#5f35a3'],
  ['plum', 'Plum', '#722c78'],
  ['wine', 'Wine', '#72304f'],
  ['rust', 'Rust', '#93401f'],
  ['black', 'Black', '#1b1c1f'],
]
export const LOOK_LETTERS = [
  ['bold', 'Bold'],
  ['fine', 'Fine'],
  ['clear', 'Clear'],
]
const idIn = (list, value) => list.some(([id]) => id === value)
export const isLookColor = (value) => idIn(LOOK_COLORS, value)
export const isLookLetters = (value) => idIn(LOOK_LETTERS, value)

const BY_ANSWERS = {
  Man: { 18: 'cobalt', 30: 'steel', 45: 'sea', 60: 'sea' },
  Woman: { 18: 'violet', 30: 'plum', 45: 'wine', 60: 'wine' },
}
/** The look their answers point to. Teens get the youngest colours and bold
 *  lettering; anyone who didn't give a gender, or is under 13, gets Tally blue. */
export function answersLook(profile = {}) {
  const confirmed = profile.onboardingAgeConfirmed === true
  const adult = confirmed && profile.ageGroup === '18+'
  const teen = confirmed && profile.ageGroup === '13-17'
  const band = adult ? (profile.exactAge ? bandOf(profile.exactAge) : profile.ageBand) : teen ? 18 : null
  const letters = (adult && { 30: 'fine', 45: 'clear', 60: 'clear' }[band]) || 'bold'
  return { color: BY_ANSWERS[profile.gender]?.[band] || 'tally', letters, ...voiceOf(profile, letters) }
}
/** How the headlines sound, on top of the age cut: gender sets how soft the
 *  letters are, sport and experience how heavy, wanting variety how playful. */
export function voiceOf(profile = {}, letters = 'bold') {
  const tone = { Woman: 'soft', Man: 'sharp' }[profile.gender] || 'even'
  const lifter = ['Build muscle', 'Get stronger'].includes(profile.goal)
  const energy =
    profile.sports?.length && profile.sportPriority === 'sport'
      ? 'athletic'
      : profile.experience === 'Experienced' || (lifter && profile.experience === 'Some experience')
        ? 'strong'
        : profile.experience === 'Starting out'
          ? 'easy'
          : 'steady'
  const play = profile.variety === 'more' || (tone === 'soft' && letters === 'bold') ? 'on' : 'off'
  return { tone, energy, play }
}
/** What's on screen: their own picks first, then what their answers point to. */
export function lookOf(settings) {
  const auto = answersLook(settings?.training)
  const own = settings?.display || {}
  // Lettering they picked themselves is shown exactly as picked, with no voice on top.
  const picked = isLookLetters(own.letters)
  return {
    color: isLookColor(own.color) ? own.color : auto.color,
    letters: picked ? own.letters : auto.letters,
    ...(picked ? { tone: 'even', energy: 'steady', play: 'off' } : voiceOf(settings?.training, auto.letters)),
  }
}
