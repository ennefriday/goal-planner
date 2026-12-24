import type { TimelineDay } from '@goalwren/data'
import { daysBetween } from '@goalwren/domain'

/** The path of a line in a box of 100 by 100. Each value holds until the day of the next, so it goes in steps. */
export function linePoints(days: readonly TimelineDay[]): string {
  const first = days[0]
  const last = days.at(-1)
  if (!first || !last) return ''
  const span = Math.max(1, daysBetween(first.day, last.day))
  const round = (value: number) => Math.round(value * 100) / 100
  return days
    .map(({ day, percent }, index) => {
      const x = round((daysBetween(first.day, day) / span) * 100)
      const y = round(100 - percent)
      return index === 0 ? `L${x} ${y}` : `H${x} V${y}`
    })
    .join(' ')
}
