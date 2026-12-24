/** What the user can choose about notifications, and when a task reminds. The planning is in `reminders.ts`. */
import { addDays, type Day, momentOf } from './day'

/** One switch each. `all` is the main one, and holds the quiet hours. */
export const NOTIFY_TYPES = [
  'habits',
  'tasks',
  'morning',
  'deadlines',
  'evening',
  'review',
] as const
export type NotifyType = (typeof NOTIFY_TYPES)[number]

/** Clock times such as "22:00". It may go past midnight. */
export interface QuietHours {
  from: string
  to: string
}

export interface NotifySettings {
  /** The main switch. */
  enabled: boolean
  /** Null while they are off. */
  quiet: QuietHours | null
  /** `time` is when habits without a time are brought up. */
  habits: { enabled: boolean; time: string; followUps: number }
  tasks: { enabled: boolean }
  morning: { enabled: boolean; time: string }
  /** They come with the morning one, or at its time when that is off. */
  deadlines: { enabled: boolean }
  evening: { enabled: boolean; time: string }
  /** On the last day of the week. */
  review: { enabled: boolean; time: string }
}

/** What applies until the user chooses. */
export const NOTIFY_DEFAULTS: NotifySettings = {
  enabled: true,
  quiet: null,
  habits: { enabled: true, time: '20:00', followUps: 2 },
  tasks: { enabled: true },
  morning: { enabled: true, time: '08:00' },
  deadlines: { enabled: true },
  evening: { enabled: true, time: '20:00' },
  review: { enabled: true, time: '18:00' },
}
/** What quiet hours start with when they are switched on. */
export const QUIET_DEFAULT: QuietHours = { from: '22:00', to: '07:00' }

/** Is a clock time in the quiet hours? The end itself is not: that is when what was held back comes. */
export function inQuietHours(quiet: QuietHours | null, time: string): boolean {
  if (!quiet || quiet.from === quiet.to) return false
  const { from, to } = quiet
  return from < to ? from <= time && time < to : from <= time || time < to
}

/** Null means at the due time. */
export const TASK_REMINDS = ['off', '10m', '1h', '1d', 'chosen'] as const
export type TaskRemind = (typeof TASK_REMINDS)[number]

export interface RemindingTask {
  dueDate: Day | null
  dueTime: string | null
  remind: TaskRemind | null
  /** The moment for `chosen`. */
  reminderAt: string | null
}

const MINUTES_BEFORE = { '10m': 10, '1h': 60 }

/**
 * When a task reminds by itself, or null. Without a due time only a chosen moment does, and the morning one names it.
 * Its date and time are what the calendar and clock say, also after midnight. "1 day before" is the same time on the
 * day before, also when the clocks change in between.
 */
export function taskReminderAt(task: RemindingTask, timeZone: string): Date | null {
  const { dueDate, dueTime, remind, reminderAt } = task
  if (remind === 'off') return null
  if (remind === 'chosen') return reminderAt === null ? null : new Date(reminderAt)
  if (!dueDate || !dueTime) return null
  if (remind === '1d') return momentOf(addDays(dueDate, -1), dueTime, timeZone)
  const minutes = remind ? MINUTES_BEFORE[remind] : 0
  return new Date(momentOf(dueDate, dueTime, timeZone).getTime() - minutes * 60_000)
}
