import type { Day, WeekStart } from '../day'
import type { NotifySettings, RemindingTask } from '../notify'
import type { HabitHistory } from '../schedule'
import type { ReminderSlot } from './slots'

export interface ReminderHabit {
  id: string
  name: string
  history: HabitHistory
  /** Without times it shares the general reminder. `followUps` null means the usual number. */
  times: readonly { time: string; followUps: number | null }[]
}

/** A routine with a set time. It reminds once for everything in it. */
export interface ReminderRoutine {
  id: string
  name: string
  /** A day is done once every step of it is done or skipped. */
  history: HabitHistory
  time: string
  habitIds: readonly string[]
  /** Has steps that are not habits, so there is something to do on every planned day. */
  hasSimpleSteps: boolean
}

export interface ReminderTask extends RemindingTask {
  id: string
  title: string
}

/** The date of a goal or milestone that is still to be reached. */
export interface Deadline {
  type: 'goal' | 'milestone'
  id: string
  title: string
  day: Day
}

/** Everything saved that decides the notifications. */
export interface ReminderFacts {
  settings: NotifySettings
  dayEndsAt: number
  weekStart: WeekStart
  /** Active habits, in the user's order. */
  habits: readonly ReminderHabit[]
  /** Those with a time and at least one step. */
  routines: readonly ReminderRoutine[]
  /** The open ones due from `firstReminderDay` to `lastReminderDay`, or with a chosen moment on those days. */
  tasks: readonly ReminderTask[]
  /** How many other open ones were due before that. */
  lateTasks: number
  /** Up to a week after `lastReminderDay`. */
  deadlines: readonly Deadline[]
  /** The days with an evening check-in. */
  checkIns: readonly Day[]
  /** The first day with anything to look back on. Null when there is none, or it isn't known yet. */
  firstUse: Day | null
}

/** One tap on Snooze. A notification that stood for several things comes back as one. */
export interface Snooze {
  slots: readonly ReminderSlot[]
  until: Date
}

export interface ReminderMoment {
  now: Date
  timeZone: string
  snoozes: readonly Snooze[]
  /** The first day of the week that was looked back on last, or put away. */
  reviewed?: Day | null
}

/** One thing a notification says, as it will be when it comes. */
export interface ReminderPart extends ReminderSlot {
  /** Of the item. For the general one the open habits, and for the morning the tasks due that day without a time. */
  names: string[]
  /** For the morning: open tasks from earlier days. */
  late?: number
  /** For a goal or milestone. */
  inDays?: number
  /** For a task. */
  due?: { day: Day; time: string | null } | null
}

export interface PlannedReminder {
  /** A positive 32-bit number. The same reminder has the same one every time. */
  id: number
  at: Date
  /** `held`: it would have come in the quiet hours. */
  kind: 'first' | 'follow_up' | 'snooze' | 'held'
  /** The user's own day when it comes. */
  on: Day
  /** What the calendar and the clock show then. */
  date: Day
  time: string
  parts: ReminderPart[]
}
