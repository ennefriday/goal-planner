import { TZDate } from '@date-fns/tz'
import { addDays, dayOf, momentOf } from '../day'
import { inQuietHours, type QuietHours } from '../notify'

/** Minutes after midnight as "03:00". */
export function clockOf(minutes: number): string {
  const two = (value: number) => String(value).padStart(2, '0')
  return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`
}

/** What the clock shows at a moment, such as "06:00". */
export function timeAt(at: Date, timeZone: string): string {
  const local = new TZDate(at, timeZone)
  return clockOf(local.getHours() * 60 + local.getMinutes())
}

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))

/** The moment itself, or the end of the quiet hours it falls in. */
export function afterQuiet(quiet: QuietHours | null, at: Date, timeZone: string): Date {
  if (!quiet) return at
  const time = timeAt(at, timeZone)
  if (!inQuietHours(quiet, time)) return at
  const date = dayOf(at, timeZone)
  const end = momentOf(quiet.to > time ? date : addDays(date, 1), quiet.to, timeZone)
  if (end > at) return end
  // The clocks went back, so this is the second time today that they show this. Its end is the second one too.
  return new Date(at.getTime() + (minutesOf(quiet.to) - minutesOf(time)) * 60_000)
}
