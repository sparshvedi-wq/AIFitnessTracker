import Icon from '../Icon.jsx'
import { trainingEventContext } from '../../lib/training-events.js'
import { labelForKey } from '../../lib/date.js'
// The next game or event, or a way to add one unless `hideEmpty` (Home keeps that on Train).
export default function EventShortcut({ state, today, now, nav, hideEmpty = false }) {
  const next = trainingEventContext(state.settings.training, { today, now }).next
  if (!next && hideEmpty) return null
  return (
    <button className="home-row" onClick={() => nav.openEvents(next ? 'list' : 'add')}>
      <span className="min-w-0 truncate">{next ? next.title : 'Add an event'}</span>
      {next ? (
        <span className="shrink-0 pl-3 text-muted">{labelForKey(next.date)}</span>
      ) : (
        <Icon name="plus" size={20} className="text-accent" />
      )}
    </button>
  )
}
