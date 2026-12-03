const LOOKS = [
  ['athletic', 'Everyday fit', 'look-everyday'],
  ['balanced', 'Athletic', 'look-sport'],
  ['powerful', 'Muscular', 'look-muscular'],
]
export function physiqueOptions() {
  return LOOKS.map(([id, label, scene]) => ({ id, label, scene }))
}
export function physiqueChoice(profile) {
  return profile.idealPhysique?.goal === profile.goal &&
    physiqueOptions(profile.goal, profile.ageGroup).some((o) => o.id === profile.idealPhysique?.id)
    ? profile.idealPhysique.id
    : null
}
