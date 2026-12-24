import type { PlannedReminder } from '@goalwren/domain'
import type { Reminder } from '@goalwren/platform/reminders'

const NAMED = 3

const BODY = {
  first: 'It’s time.',
  follow_up: 'Still open today.',
  snooze: 'Snoozed earlier. Still open.',
}

/** A planned reminder as it will read on the phone. */
export function toReminder(planned: PlannedReminder): Reminder {
  const { kind, names, habitId, routineId, day, time, id, at } = planned
  const slot = { habitId, ...(routineId && { routineId }), day, time }
  if (names.length === 1) {
    const body = BODY[kind === 'general' ? 'follow_up' : kind]
    return { id, at, slot, title: names[0] ?? '', body }
  }
  const more = names.length - NAMED
  const list = more > 0 ? [...names.slice(0, NAMED), `${more} more`] : names
  const body = new Intl.ListFormat('en-GB').format(list)
  return { id, at, slot, title: `${names.length} habits still open`, body }
}
