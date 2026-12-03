// One reference-locked, unisex character. Scene variation never changes theme.
const base = import.meta.env?.BASE_URL || '/'
export const onboardingImage = (name) => base + 'onboarding/' + name

export const ONBOARDING_ART = {
  'look-everyday': onboardingImage('m1-look-everyday.png'),
  'look-sport': onboardingImage('m1-look-sport.png'),
  'look-muscular': onboardingImage('m1-look-muscular.png'),
  'physique-athletic': onboardingImage('m1-physique-athletic.webp'),
  'physique-balanced': onboardingImage('m1-physique-balanced.webp'),
  'physique-powerful': onboardingImage('m1-physique-powerful.webp'),
  neutral: onboardingImage('m1-neutral.webp'),
  welcome: onboardingImage('m1-welcome.webp'),
  goal: onboardingImage('m1-goal.webp'),
  experience: onboardingImage('m1-experience.webp'),
  sports: onboardingImage('m1-sports.webp'),
  priority: onboardingImage('m1-priority.webp'),
  location: onboardingImage('m1-location.webp'),
  equipment: onboardingImage('m1-equipment.webp'),
  movement: onboardingImage('m1-movement.webp'),
  time: onboardingImage('m1-time.webp'),
  rhythm: onboardingImage('m1-rhythm.webp'),
  manual: onboardingImage('m1-manual.webp'),
  photos: onboardingImage('m1-photos.webp'),
  review: onboardingImage('m1-review.webp'),
  muscle: onboardingImage('m1-v3-muscle.webp'),
  strength: onboardingImage('m1-v3-strength.webp'),
  weight: onboardingImage('m1-v3-weight.webp'),
  gym: onboardingImage('m1-v3-gym.webp'),
}

export function onboardingScene(step, profile = {}, response = false) {
  if (response && step === 'sports' && !profile.sports?.length) return 'rhythm'
  if (response && step === 'equipment' && !profile.equipment?.length) return 'time'
  if (response)
    // One scene per chapter recap, never the scene the question just showed.
    return (
      {
        goal: 'review',
        experience: 'experience',
        about: 'review',
        'sport-choice': 'priority',
        priority: 'sports',
        home: profile.location === 'gym' ? 'gym' : 'location',
        equipment: 'location',
        'home-loads': 'location',
        movement: 'location',
        time: 'welcome',
        rhythm: 'movement',
        comfort: 'welcome',
      }[step] || 'review'
    )
  if (step === 'goal')
    return (
      {
        'Build muscle': 'muscle',
        'Get stronger': 'strength',
        'Lose weight': 'weight',
        'General fitness': 'rhythm',
      }[profile.goal] || 'neutral'
    )
  if (step === 'location')
    return { gym: 'gym', home: 'equipment', 'on-the-go': 'movement' }[profile.location] || 'location'
  if (step === 'experience') return 'neutral'
  return (
    {
      welcome: 'welcome',
      goal: 'goal',
      experience: 'experience',
      about: 'neutral',
      sports: 'sports',
      'sport-choice': 'sports',
      priority: 'priority',
      location: 'location',
      home: 'equipment',
      equipment: 'equipment',
      'home-loads': 'equipment',
      movement: 'movement',
      time: 'time',
      rhythm: 'rhythm',
      comfort: 'neutral',
      photos: 'photos',
      manual: 'manual',
      review: 'review',
    }[step] || 'neutral'
  )
}

// The scene that matches what a planned session is for (Home's training card).
export function planScene(plan = {}, goal) {
  if (['recovery', 'movement'].includes(plan.kind) || plan.mode === 'movement') return 'movement'
  if (plan.kind === 'sport') return 'sports'
  return { 'Build muscle': 'muscle', 'Get stronger': 'strength', 'Lose weight': 'weight' }[goal] || 'rhythm'
}
