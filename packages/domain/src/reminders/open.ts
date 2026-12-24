/** Which habits and routines are still open on a day, and which of them remind by themselves. */
import { addDays, type Day, monthOf } from '../day'
import {
  type HabitHistory,
  isScheduledOn,
  LATE_DAYS,
  occasionsOf,
  unitOf,
  versionOn,
} from '../schedule'
import type { ReminderFacts, ReminderHabit, ReminderRoutine } from './facts'
import type { ReminderSlot } from './slots'

/**
 * Minutes after the set time. Asleep, Android 11 and older let an app send only one reminder every nine
 * minutes, so they stay further apart than that.
 */
export const FOLLOW_UPS_AFTER = [15, 45]
export const MAX_FOLLOW_UPS = FOLLOW_UPS_AFTER.length

/** The first day whose logs count for reminders: this week's and this month's, also two days ago. */
export function firstReminderLog(today: Day): Day {
  return addDays(monthOf(addDays(today, -LATE_DAYS)).start, -6)
}

type Timed = Pick<ReminderSlot, 'type' | 'id'> & { times: ReminderHabit['times'] }

/** The routines and habits that remind at their own times on a day and are still open on it. */
export function timedOn(facts: ReminderFacts, day: Day, today: Day): Timed[] {
  const { habits, routines } = facts
  const inRoutines = habitsInRoutines(facts, day, today)
  return [
    ...routines
      .filter((routine) => isAsked(routine, habits, day) && isOpenOn(routine, day, today))
      .map(({ id, time }) => ({
        type: 'routine' as const,
        id,
        times: [{ time, followUps: null }],
      })),
    ...habits
      .filter(({ id, times }) => times.length > 0 && !inRoutines.has(id))
      .filter((habit) => isOpenOn(habit, day, today))
      .map(({ id, times }) => ({ type: 'habit' as const, id, times })),
  ]
}

/** The names of what a habit's, routine's or the general reminder is about, as far as it is still open. */
export function openNames(facts: ReminderFacts, slot: ReminderSlot, today: Day): string[] {
  const { habits, routines } = facts
  const { type, id, day } = slot
  if (type === 'routine') {
    const routine = routines.find((each) => each.id === id)
    const isOpen = routine && isAsked(routine, habits, day) && isOpenOn(routine, day, today)
    return isOpen ? [routine.name] : []
  }
  if (type === 'habit') {
    const habit = habits.find((each) => each.id === id)
    return habit && isOpenOn(habit, day, today) ? [habit.name] : []
  }
  const inRoutines = habitsInRoutines(facts, day, today)
  return habits
    .filter(({ id, times }) => times.length === 0 && !inRoutines.has(id))
    .filter((habit) => isOpenOn(habit, day, today))
    .map(({ name }) => name)
}

/** Is it a day of the routine, and is there anything in it that day? */
function isAsked(
  { history, habitIds, hasSimpleSteps }: ReminderRoutine,
  habits: readonly ReminderHabit[],
  day: Day,
): boolean {
  if (!isScheduledOn(history, day)) return false
  if (hasSimpleSteps) return true
  return habits.some((habit) => habitIds.includes(habit.id) && isScheduledOn(habit.history, day))
}

/**
 * The habits that a routine reminds about on a day, so they don't by themselves. A weekly routine that had its
 * times on other days asks for nothing more, and leaves its habits to their own times.
 */
function habitsInRoutines({ habits, routines }: ReminderFacts, day: Day, today: Day): Set<string> {
  return new Set(
    routines
      .filter((routine) => isAsked(routine, habits, day))
      .filter((routine) => isDoneOn(routine, day) || isOpenOn(routine, day, today))
      .flatMap(({ habitIds }) => habitIds),
  )
}

type WithDays = { history: HabitHistory }

const isDoneOn = ({ history }: WithDays, day: Day): boolean =>
  history.logs.some((log) => log.done && log.day === day)

/** Scheduled and not done, and for a weekly or monthly schedule, its target not reached. */
function isOpenOn(item: WithDays, day: Day, today: Day): boolean {
  const { history } = item
  if (!isScheduledOn(history, day) || isDoneOn(item, day)) return false
  const version = versionOn(history.versions, day)
  if (!version || unitOf(version) === 'day') return true
  // Older weeks and months don't matter here, and walking through years of them would be slow.
  const from = firstReminderLog(today)
  const recent = history.firstDay < from ? { ...history, firstDay: from } : history
  const period = occasionsOf(recent, day > today ? day : today).find(
    (occasion) => occasion.unit !== 'day' && occasion.end >= day,
  )
  return !period || period.done < period.target
}
