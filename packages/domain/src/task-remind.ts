/** What "Remind me" on a task offers, when it will really come, and what a new date or time does to it. */
import { TZDate } from '@date-fns/tz'
import { format } from 'date-fns'
import { addDays, type Day, dayOf, daysBetween, momentOf } from './day'
import {
  inQuietHours,
  type NotifySettings,
  type QuietHours,
  type RemindingTask,
  type TaskRemind,
  taskReminderAt,
} from './notify'

const EARLIER = ['10m', '1h', '1d'] as const
const isEarlier = (remind: TaskRemind | null): remind is (typeof EARLIER)[number] =>
  remind === '10m' || remind === '1h' || remind === '1d'

/** The clock time at a moment, such as "08:50". */
const timeAt = (at: Date, timeZone: string) => format(new TZDate(at, timeZone), 'HH:mm')

/** The day and clock time of a chosen moment. */
export const momentParts = (at: string, timeZone: string): { day: Day; time: string } => ({
  day: dayOf(new Date(at), timeZone),
  time: timeAt(new Date(at), timeZone),
})

/** When something meant for a day and time inside the quiet hours comes instead. */
export function afterQuietHours(quiet: QuietHours | null, day: Day, time: string) {
  if (!quiet || !inQuietHours(quiet, time)) return { day, time }
  return { day: time < quiet.to ? day : addDays(day, 1), time: quiet.to }
}

/**
 * What must be saved with a change to a task, so that its reminder still makes sense. Without a time there is no
 * "1 hour before". A chosen moment moves by as many days as the task does. When the task is still ahead but its
 * reminder no longer is, it goes back to the usual one. What the user chooses in the same change stays.
 */
export function remindFor(
  before: RemindingTask,
  change: Partial<RemindingTask>,
  now: Date,
  timeZone: string,
): Partial<Pick<RemindingTask, 'remind' | 'reminderAt'>> {
  const after = { ...before, ...change }
  const { dueDate, dueTime, remind } = after
  const earlier = isEarlier(remind)
  if (earlier && !(dueDate && dueTime)) return { remind: null }
  const isGiven = change.remind !== undefined || change.reminderAt !== undefined
  if (isGiven || (!earlier && remind !== 'chosen')) return {}

  const moved = before.dueDate && dueDate ? daysBetween(before.dueDate, dueDate) : 0
  if (moved === 0 && (dueTime === before.dueTime || !earlier)) return {}
  if (remind === 'chosen' && after.reminderAt) {
    const { day, time } = momentParts(after.reminderAt, timeZone)
    after.reminderAt = momentOf(addDays(day, moved), time, timeZone).toISOString()
  }
  const at = taskReminderAt(after, timeZone)
  const isAhead = dueDate && momentOf(dueDate, dueTime ?? '23:59', timeZone) > now
  if (at && at <= now && isAhead) return { remind: null }
  return earlier ? {} : { reminderAt: after.reminderAt }
}

/** What is wrong with a moment that is being chosen now. One chosen earlier may have passed. */
export const chosenProblem = (
  { remind, reminderAt }: Partial<RemindingTask>,
  now: Date,
): string | undefined =>
  remind === 'chosen' && reminderAt && new Date(reminderAt) <= now
    ? 'That time has passed. Choose a later one.'
    : undefined

/** The moment that "Pick a time" begins with: the last one chosen, the usual one, or the next full hour. */
export function firstChosen(task: RemindingTask, now: Date, timeZone: string): string {
  const { dueDate, dueTime, reminderAt } = task
  const usual = dueDate && momentOf(dueDate, dueTime ?? '09:00', timeZone)
  const known = [reminderAt && new Date(reminderAt), usual].find((at) => at && at > now)
  if (known) return known.toISOString()
  const hour = new Date(now.getTime() + 3_600_000)
  hour.setUTCMinutes(0, 0, 0)
  return hour.toISOString()
}

export type RemindChoice = TaskRemind | ''
const REMIND_LABELS = {
  '10m': '10 minutes before',
  '1h': '1 hour before',
  '1d': '1 day before',
}

/**
 * The choices for a task, and the one it has. Empty is what applies by itself. Without a date nothing comes by
 * itself, so there it is "Off". What could only have come in the past is not offered.
 */
export function remindChoices(
  task: RemindingTask,
  now: Date,
  timeZone: string,
): { value: RemindChoice; options: { value: RemindChoice; label: string }[] } {
  const { dueDate, dueTime, remind } = task
  const timed = !!dueDate && !!dueTime
  const pick = { value: 'chosen', label: 'Pick a time' } as const
  if (!dueDate) {
    return {
      value: remind === 'chosen' ? 'chosen' : '',
      options: [pick, { value: '', label: 'Off' }],
    }
  }
  const earlier = EARLIER.filter((each) => {
    const at = timed && taskReminderAt({ ...task, remind: each }, timeZone)
    return at && (at > now || each === remind)
  })
  return {
    value: remind === null || (isEarlier(remind) && !timed) ? '' : remind,
    options: [
      { value: '', label: timed ? 'At its time' : 'With the morning ones' },
      ...earlier.map((value) => ({ value, label: REMIND_LABELS[value] })),
      pick,
      { value: 'off', label: 'Off' },
    ],
  }
}

export type RemindPlan =
  | { kind: 'none' | 'passed' }
  /** Late tasks are counted in each morning notification. */
  | { kind: 'every-morning' }
  /** The user switched off what it would come with. */
  | { kind: 'switched-off'; by: 'all' | 'tasks' | 'morning' }
  /** `held`: it was meant for the quiet hours, and comes at their end. */
  | { kind: 'comes'; day: Day; time: string; held: boolean }

/** When a task's reminder really comes, with everything the user has set. */
export function remindPlan(
  task: RemindingTask,
  settings: NotifySettings,
  now: Date,
  timeZone: string,
): RemindPlan {
  const at = taskReminderAt(task, timeZone)
  const { dueDate, dueTime, remind } = task
  const inMorning = !at && !!dueDate && !dueTime && remind !== 'off' && remind !== 'chosen'
  if (!at && !inMorning) return { kind: 'none' }
  const type = at ? 'tasks' : 'morning'
  if (!settings.enabled) return { kind: 'switched-off', by: 'all' }
  if (!settings[type].enabled) return { kind: 'switched-off', by: type }

  const meant = at
    ? { day: dayOf(at, timeZone), time: timeAt(at, timeZone) }
    : { day: dueDate ?? '', time: settings.morning.time }
  const comes = afterQuietHours(settings.quiet, meant.day, meant.time)
  if (momentOf(comes.day, comes.time, timeZone) <= now) {
    return { kind: at ? 'passed' : 'every-morning' }
  }
  return { kind: 'comes', ...comes, held: inQuietHours(settings.quiet, meant.time) }
}
