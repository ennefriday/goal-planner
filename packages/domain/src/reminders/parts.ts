/** What there is to say about a slot on the day it comes. */
import { addDays, type Day, daysBetween } from '../day'
import { type RemindingTask, taskReminderAt } from '../notify'
import { isWorthReview, weekToReview } from '../review'
import { LATE_DAYS } from '../schedule'
import type { Deadline, ReminderFacts, ReminderPart, ReminderTask } from './facts'
import { openNames } from './open'
import { isSameSlot, notifyTypeOf, type ReminderSlot } from './slots'

/** How many days before its date each is brought up. */
const DAYS_BEFORE: Record<Deadline['type'], readonly number[]> = {
  goal: [7, 1, 0],
  milestone: [1, 0],
}

export interface View {
  facts: ReminderFacts
  /** The user's own day now. */
  today: Day
  reviewed: Day | null
  /** Those that remind. */
  tasks: Map<string, { task: ReminderTask; slot: ReminderSlot }>
}

export function viewOf(facts: ReminderFacts, today: Day, reviewed: Day | null = null): View {
  const tasks: View['tasks'] = new Map()
  for (const task of facts.tasks) {
    const slot = taskSlot(task)
    if (slot) tasks.set(task.id, { task, slot })
  }
  return { facts, today, reviewed, tasks }
}

/** `on` is the user's own day when it comes. Null once there is nothing left to do about it. */
export function partOf(view: View, slot: ReminderSlot, on: Day): ReminderPart | null {
  const { facts, today, reviewed, tasks } = view
  const type = notifyTypeOf(slot)
  if (!type || !facts.settings[type].enabled) return null
  const isThatDay = slot.day === on
  switch (slot.type) {
    case 'habit':
    case 'routine':
    case 'general': {
      if (slot.day < addDays(on, -LATE_DAYS)) return null
      const names = openNames(facts, slot, today)
      return names.length > 0 ? { ...slot, names } : null
    }
    case 'task': {
      const now = tasks.get(slot.id ?? '')
      return now && isSameSlot(now.slot, slot) ? taskPart(now.task, slot) : null
    }
    case 'morning': {
      const names = facts.tasks
        .filter(({ dueDate, dueTime, remind }) => {
          return dueDate === on && !dueTime && remind !== 'off' && remind !== 'chosen'
        })
        .map(({ title }) => title)
      const late = facts.lateTasks + facts.tasks.filter((task) => isLate(task, on)).length
      // What is late never comes by itself. It would be the same every morning.
      return isThatDay && names.length > 0 ? { ...slot, names, late } : null
    }
    case 'goal':
    case 'milestone': {
      const deadline = facts.deadlines.find(({ type, id }) => type === slot.type && id === slot.id)
      if (!isThatDay || !deadline || !isNear(deadline, on)) return null
      return { ...slot, names: [deadline.title], inDays: daysBetween(on, deadline.day) }
    }
    case 'evening':
      return isThatDay && !facts.checkIns.includes(on) ? { ...slot, names: [] } : null
    case 'review': {
      // By its own day alone. The hour matters to the card on Today, and here the user chose it.
      const week = weekToReview(on, 'evening', facts.weekStart)
      const isOffered = week?.end === slot.day && isWorthReview(facts.firstUse, week)
      return isOffered && reviewed !== week.start ? { ...slot, names: [] } : null
    }
    default:
      return null
  }
}

const isLate = ({ dueDate }: RemindingTask, on: Day) => dueDate !== null && dueDate < on

export const isNear = ({ type, day }: Deadline, on: Day): boolean =>
  DAYS_BEFORE[type].includes(daysBetween(on, day))

/**
 * What a task reminds about: its due time, or the chosen moment, which is written as in UTC so that it stays the same
 * on a journey. Null when it doesn't remind.
 */
function taskSlot(task: ReminderTask): ReminderSlot | null {
  const { id, dueDate, dueTime, remind } = task
  const at = taskReminderAt(task, 'UTC')
  if (!at) return null
  if (remind !== 'chosen' && dueDate && dueTime) {
    return { type: 'task', id, day: dueDate, time: dueTime }
  }
  const iso = at.toISOString()
  return { type: 'task', id, day: iso.slice(0, 10), time: iso.slice(11, 16) }
}

/** Has the user set anything that reminds at a time of its own? The app's own ones don't count. */
export const hasOwnReminder = ({ habits, routines, tasks }: ReminderFacts): boolean =>
  habits.some(({ times }) => times.length > 0) ||
  routines.length > 0 ||
  tasks.some((task) => taskSlot(task) !== null)

const taskPart = ({ title, dueDate, dueTime }: ReminderTask, slot: ReminderSlot): ReminderPart => ({
  ...slot,
  names: [title],
  due: dueDate ? { day: dueDate, time: dueTime } : null,
})
