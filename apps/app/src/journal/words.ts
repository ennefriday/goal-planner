import { addDays, type Day, dayWords } from '@goalwren/domain'

/** "Today", "Yesterday", "Monday 21 December", with the year when it isn't this one. */
export function dayTitle(day: Day, today: Day, locale?: string): string {
  if (day === today) return 'Today'
  if (day === addDays(today, -1)) return 'Yesterday'
  const sameYear = day.slice(0, 4) === today.slice(0, 4)
  return dayWords(
    day,
    { weekday: 'long', day: 'numeric', month: 'long', ...(!sameYear && { year: 'numeric' }) },
    locale,
  )
}

export const entriesWords = (count: number) =>
  count === 0 ? 'Not used' : `${count} ${count === 1 ? 'entry' : 'entries'}`
