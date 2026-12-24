import type { TaskSummary } from '@goalwren/data'
import { type Day, dateWords, dueWords, type TaskGroup, timeWords } from '@goalwren/domain'

export const GROUP_NAMES: Record<TaskGroup, string> = {
  overdue: 'Overdue',
  today: 'Today',
  week: 'This week',
  later: 'Later',
  none: 'No date',
}

export const PRIORITIES = ['None', 'Low', 'Medium', 'High'] as const

/** "yesterday" inside a sentence. Names of days keep their capital. */
export const inside = (words: string) =>
  /^(Today|Yesterday|Tomorrow)$/.test(words) ? words.toLowerCase() : words

/**
 * When a task is due, was due or was finished. `under` is the heading above it, which isn't said twice. Under a
 * date it keeps its words after a tick, because other ones could change its height and move the rows below.
 */
export function whenWords(task: TaskSummary['task'], today: Day, under?: TaskGroup): string | null {
  const { status, dueDate, dueTime, completedDay } = task
  if (status === 'cancelled') return 'Cancelled'
  if (status === 'done' && !under)
    return completedDay && `Done ${inside(dateWords(completedDay, today))}`
  if (!dueDate) return null
  if (dueDate < today) {
    const since = inside(dateWords(dueDate, today))
    return under === 'overdue' ? `Since ${since}` : `Overdue since ${since}`
  }
  if (under === 'today') return dueTime && timeWords(dueTime)
  return dueWords(dueDate, dueTime, today)
}
