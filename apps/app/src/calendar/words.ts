import { type Day, dateWords, longDate } from '@goalwren/domain'
import { inside } from '../tasks/words'

/** "today", "tomorrow", "on Friday 25 December" */
export function onDay(day: Day, today: Day): string {
  const near = inside(dateWords(day, today))
  return /^(today|tomorrow|yesterday)$/.test(near) ? near : `on ${longDate(day, today)}`
}
