import { isNativeApp, nativeRequest } from './native.js'

export const AGE_OPTIONS = [
  ['under-13', 'Under 13'],
  ['13-17', '13 to 17'],
  ['18+', '18 or over'],
]

/** Settings only offer the ages Tally is for. The first age question keeps all three. */
export const SETTINGS_AGE_OPTIONS = AGE_OPTIONS.filter(([id]) => id !== 'under-13')

/**
 * Tally is for 13 and over. Once someone says they are under 13 the app stays
 * closed on this device, so going back and picking another age doesn't open it.
 * Nothing they saved is deleted.
 */
export const isAgeBlocked = (training) =>
  training?.ageBlocked === true || (training?.onboardingAgeConfirmed === true && training.ageGroup === 'under-13')

export const isAdult = (profile) =>
  profile?.onboardingAgeConfirmed === true && profile.ageGroup === '18+'

export const isTeen = (profile) =>
  profile?.onboardingAgeConfirmed === true && profile.ageGroup === '13-17'

export const canUseAI = isAdult

export function ageChoiceForRange(selected, range) {
  if (range === 'manual') return { ageGroup: selected, limited: false }
  const rank = AGE_OPTIONS.findIndex(([id]) => id === selected)
  const deviceRank = AGE_OPTIONS.findIndex(([id]) => id === range)
  // Respect the younger age band when the device and the person differ.
  const reliableRank = deviceRank < 0 ? 1 : deviceRank
  return { ageGroup: AGE_OPTIONS[Math.min(rank, reliableRank)][0], limited: deviceRank < 0 && rank > reliableRank }
}

export async function checkAgeChoice(selected) {
  if (!isNativeApp() || window.location.protocol !== 'file:') return ageChoiceForRange(selected, 'manual')
  const range = await nativeRequest('age.range', {}, 120_000).catch(() => 'unavailable')
  return ageChoiceForRange(selected, range)
}

export function ageProfile(profile, ageGroup) {
  if (!AGE_OPTIONS.some(([id]) => id === ageGroup)) return profile
  const base = { ...profile, ageGroup, onboardingAgeConfirmed: true }
  if (ageGroup === '18+') return base
  return {
    ...base,
    ...(profile.goal === 'Lose weight' ? { goal: 'General fitness' } : {}),
    idealPhysique: null,
    weakerSide: '',
    sideTestConfirmed: false,
    confirmedFocus: [],
  }
}
