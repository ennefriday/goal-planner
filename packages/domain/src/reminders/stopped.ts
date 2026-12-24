/** What another device may still remind about, although it was done or put away on this one. */
import { addDays, type Day, dayOf, monthOf, weekOf } from '../day'
import { type HabitHistory, isPausedOn, isScheduledOn, unitOf, versionOn } from '../schedule'
import type { ReminderFacts, ReminderMoment } from './facts'
import { openNames } from './open'
import { partOf, viewOf } from './parts'
import { firstReminderDay, lastPlannedDay } from './plan'
import type { ReminderSlot, SlotType } from './slots'

/** What changed. With a day, something was done on it. Without one, the item itself changed. */
export interface Touched {
  type: 'habit' | 'routine' | 'task' | 'goal' | 'milestone' | 'morning' | 'evening'
  id?: string
  day?: Day
}

/** Reminders that are over. A field that is left out stands for all. */
export interface Over {
  type: SlotType
  id?: string
  day?: Day
}

export function whatStopped(
  facts: ReminderFacts,
  moment: ReminderMoment,
  touched: readonly Touched[],
): Over[] {
  const today = dayOf(moment.now, moment.timeZone, facts.dayEndsAt)
  const view = viewOf(facts, today, moment.reviewed)
  const days: Day[] = []
  for (let day = firstReminderDay(today); day <= lastPlannedDay(today); day = addDays(day, 1)) {
    days.push(day)
  }
  const isOpen = (slot: Omit<ReminderSlot, 'time'>) =>
    openNames(facts, { ...slot, time: '' }, today).length > 0
  const over = new Map<string, Over>()
  const add = (one: Over) => over.set(`${one.type} ${one.id} ${one.day}`, one)
  const addClosed = (type: 'habit' | 'routine' | 'general', on: readonly Day[], id?: string) => {
    for (const day of on) if (!isOpen({ type, id, day })) add({ type, ...(id && { id }), day })
  }

  /** The days on which this one no longer reminds, because of what was done or changed. */
  function closedDays({ type, id, day }: Touched): readonly Day[] {
    const item = (type === 'habit' ? facts.habits : facts.routines).find((each) => each.id === id)
    // A weekly or monthly one that has reached its target is quiet for the rest of its week or month.
    if (day) return item ? [day, ...restOf(item.history, day)] : [day]
    if (!item || !days.some((each) => isOpen({ type: type as SlotType, id, day: each })))
      return days
    return days.filter((each) => isPausedOn(item.history.pauses, each))
  }

  for (const one of touched) {
    const { type, id, day } = one
    if (type === 'habit' || type === 'routine') {
      const closed = closedDays(one)
      if (closed === days) add({ type, id })
      else addClosed(type, closed, id)
      if (type === 'routine') continue
      // The habit may have been the last one in a routine or in the reminder for those without a time.
      const habit = facts.habits.find((each) => each.id === id)
      if (!habit || habit.times.length === 0) addClosed('general', closed)
      for (const { id, habitIds, history } of facts.routines) {
        if (!habitIds.includes(one.id ?? '')) continue
        const planned = closed.filter((each) => isScheduledOn(history, each))
        addClosed('routine', planned, id)
      }
    } else if (type === 'morning' || type === 'evening') {
      if (day && !partOf(view, { type, day, time: '' }, day)) add({ type, day })
    } else {
      const stillThere =
        type === 'task'
          ? view.tasks.has(id ?? '')
          : facts.deadlines.some((each) => each.type === type && each.id === id)
      if (!stillThere) add({ type, id })
    }
  }
  return [...over.values()]
}

/** The days after it in the same week or month, for a schedule that counts by those. */
function restOf({ versions }: HabitHistory, day: Day): Day[] {
  const version = versionOn(versions, day)
  if (!version || unitOf(version) === 'day') return []
  const { end } = unitOf(version) === 'week' ? weekOf(day, version.weekStart) : monthOf(day)
  const rest: Day[] = []
  for (let next = addDays(day, 1); next <= end; next = addDays(next, 1)) rest.push(next)
  return rest
}
