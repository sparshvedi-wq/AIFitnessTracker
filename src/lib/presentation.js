import { sportById } from './sports.js'

// Why today's session differs from a usual one, or '' when it doesn't. Shown as
// a notice on the training card; the plain description below adds nothing there.
export function planNote(plan) {
  if (!plan.items.length) return 'No exercises match today’s check-in.'
  if (plan.movement?.position === 'seated') return 'Light seated movement.'
  if (/restart after time away/i.test(plan.focus)) return 'A lighter return to training.'
  // A normal practice or activity nearby only eases the muscles it uses.
  if (plan.schedule?.lighter && plan.schedule.systemic === false && plan.schedule.muscles?.length) {
    const source = plan.schedule.reasonEvent
    const name = source?.title || source?.name
    const areas = plan.schedule.muscles.join(', ').toLowerCase()
    return name
      ? `Easier on your ${areas} ${plan.schedule.reasonPhase === 'before' ? 'before' : 'after'} ${name.toLowerCase()}.`
      : `Training as usual, easier on your ${areas}.`
  }
  if (plan.schedule?.lighter) {
    const source = plan.schedule.reasonEvent
    const name = source?.title || source?.name
    if (plan.schedule.reasonPhase === 'after' && source?.status === 'planned')
      return 'Lighter work around your planned activity.'
    return name
      ? `Lighter work ${plan.schedule.reasonPhase || 'around'} ${name.toLowerCase()}.`
      : 'Lighter work around your recent activity.'
  }
  if (plan.schedule?.preparation)
    return `Balanced training with a little ${sportById(plan.schedule.preparation.sport).name.toLowerCase()} preparation.`
  return plan.focus || ''
}

// Said out loud only when today really is different from a usual day.
export const dayNote = (plan) =>
  !plan.items.length ||
  plan.schedule?.lighter ||
  plan.schedule?.preparation ||
  plan.movement?.position === 'seated' ||
  /restart/i.test(plan.focus || '')
    ? planNote(plan)
    : ''

// "1 set", "3 sets". Every count shown to people goes through here.
export const count = (n, word, plural = `${word}s`) => `${n} ${n === 1 ? word : plural}`
