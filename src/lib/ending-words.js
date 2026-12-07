export const GOALS = {
  'Build muscle': {
    action: 'build muscle',
    practice: 'building muscle',
    sport: 'Build muscle at your pace.',
    scene: 'What felt new starts to feel like yours.',
    pay: 'See what steady sessions build.',
    reasons: [
      ['Feel more capable', 'Feel more capable.'],
      ['Build a routine that sticks', 'A routine that sticks.'],
      ['See progress in my lifts', 'Watch your lifts climb.'],
      ['Try a new challenge', 'Make it your challenge.'],
    ],
  },
  'Get stronger': {
    action: 'get stronger',
    practice: 'getting stronger',
    sport: 'Build strength for your week.',
    scene: 'Something you used to skip, you try.',
    pay: 'See what you can build.',
    reasons: [
      ['Feel more capable day to day', 'Strength for every day.'],
      ['Get comfortable with lifting', 'Lifting that feels natural.'],
      ['Get past a plateau', 'Get moving again.'],
      ['Keep training consistently', 'A rhythm you keep.'],
    ],
  },
  'Lose weight': {
    action: 'start working toward your goal',
    practice: 'getting active consistently',
    sport: 'Find a routine you can keep.',
    scene: 'You head out with energy to spare.',
    pay: 'Make movement part of your week.',
    reasons: [
      ['Get active more often', 'Moving more, easily.'],
      ['Keep up with the things I enjoy', 'More of what you enjoy.'],
      ['Build a routine I can keep', 'A rhythm that fits.'],
      ['Feel more confident moving', 'Confident in every move.'],
    ],
  },
  'General fitness': {
    action: 'feel fitter',
    practice: 'building fitness',
    sport: 'Feel fitter for your sport.',
    scene: 'Someone asks if you’re coming. You don’t hesitate.',
    pay: 'Give yourself room to move.',
    reasons: [
      ['Have more energy', 'Energy for your whole day.'],
      ['Enjoy moving more', 'Sessions you look forward to.'],
      ['Keep up with my hobbies', 'Room for what you love.'],
      ['Find a routine I can keep', 'Training that fits your week.'],
    ],
  },
}

export const BARRIERS = [
  { answer: 'Getting started', reflection: 'It starts with one session.' },
  { answer: 'Keeping it going on busy weeks', reflection: 'Busy weeks don’t have to end it.' },
  { answer: 'Knowing what to do', reflection: 'You’ll know what to do.' },
  { answer: 'None of these' },
]

// Wardrobe choices describe personal style. IDs stay stable in saved drafts.
export const WEAR_FEMININE = [
  ['crop', 'A crop top', 'a crop top'],
  ['leggings', 'Leggings', 'your favorite leggings'],
  ['swim', 'A bikini', 'a bikini'],
]

export const WEAR_MASCULINE = [
  ['compression', 'A compression shirt', 'a compression shirt'],
  ['tee', 'A regular T-shirt', 'your favorite T-shirt'],
  ['shirtless', 'Going shirtless'],
]

export const WEAR_NEUTRAL = [
  ['tee', 'A favorite T-shirt', 'your favorite T-shirt'],
  ['swimwear', 'Swimwear', 'swimwear you like'],
]

export const WEAR = [
  ['everyday', 'An everyday outfit I love', 'an everyday outfit you love'],
  ['occasion', 'Something for a special day', 'something you picked for a special day'],
]

export const PREVIOUS_WEAR = [
  ['comfort', 'Whatever feels comfortable', 'something comfortable'],
  ['training', 'My favorite workout clothes', 'your favorite workout clothes'],
  ['team', 'My team kit', 'your team kit'],
]

// The imagine scenes for what they picked to wear: the moment it goes right.
// [scene, adult beat]. Teens get the scene alone.
export const WEAR_DREAM = {
  crop: ['Picture yourself in that crop top, out in the sun.', 'No adjusting it. No second thoughts.'],
  leggings: ['Picture walking out in just your leggings.', 'Nothing tied around your waist.'],
  swim: ['Picture the beach. The bikini. You.', 'You don’t reach for a towel once.'],
  swimsuit: ['Picture the pool day. Swimsuit on, straight in.'],
  compression: ['Picture that compression shirt fitting just right.', 'Shoulders filling it out.'],
  tee: ['Picture your favorite T-shirt fitting the way it should.', 'Snug in the arms.'],
  shirtless: ['Picture the shirt coming off at the beach.', 'No hesitation.'],
  swimwear: ['Picture the pool, in swimwear you love.', 'No cover-up.'],
  everyday: ['Picture an outfit you love, fitting just right.', 'You don’t change twice.'],
  occasion: ['Picture the outfit for the big day.', 'It fits like it was made for you.'],
  comfort: ['Picture pulling on anything at all.', 'And liking what you see.'],
  training: ['Picture your favorite workout clothes fitting right.', 'You walk in like you own the place.'],
  team: ['Picture pulling on your team kit before the game.', 'It fits like it should.'],
}
// Adults 18–44 see the moment it goes wrong first. Never shown to anyone under 18.
export const WEAR_FEAR = {
  crop: 'Imagine putting on that crop top, then reaching for something to cover up.',
  leggings: 'Imagine wearing leggings with a shirt tied around your waist.',
  swim: 'Imagine the beach, with a towel around you all day.',
  compression: 'Imagine a compression shirt you won’t wear without a hoodie.',
  tee: 'Imagine checking twice before you leave in a T-shirt.',
  shirtless: 'Imagine being the only one at the pool who keeps a shirt on.',
  swimwear: 'Imagine the pool, and staying under the water.',
  everyday: 'Imagine trying on outfit after outfit, then changing back.',
  occasion: 'Imagine the photos from the big day, and not wanting to see them.',
  comfort: 'Imagine picking clothes just to hide in.',
  training: 'Imagine picking the baggiest thing you own for the gym.',
  team: 'Imagine your team kit feeling a size too tight.',
}
