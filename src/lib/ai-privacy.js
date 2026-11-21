export const AGE_OPTIONS = [
  ['under-13', 'Under 13'],
  ['13-17', '13 to 17'],
  ['18+', '18 or over'],
]

export const canUseAI = (profile) =>
  profile?.onboardingAgeConfirmed === true && profile.ageGroup === '18+'

export function ageProfile(profile, ageGroup) {
  if (!AGE_OPTIONS.some(([id]) => id === ageGroup)) return profile
  const base = { ...profile, ageGroup, onboardingAgeConfirmed: true }
  if (ageGroup === '18+') return base
  return {
    ...base,
    ...(profile.goal === 'Lose weight' ? { goal: 'General fitness', idealPhysique: null } : {}),
    weakerSide: '',
    sideTestConfirmed: false,
    confirmedFocus: [],
  }
}
