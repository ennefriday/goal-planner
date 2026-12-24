import type { TimelineDay } from '@goalwren/data'
import { daysBetween, type Period } from '@goalwren/domain'

/** The path of a line in a box of 100 by 100. Each value holds until the day of the next, so it goes in steps. */
export function linePoints(days: readonly TimelineDay[], period?: Period): string {
  const start = period?.start ?? days[0]?.day ?? ''
  const end = period?.end ?? days.at(-1)?.day ?? ''
  const span = Math.max(1, daysBetween(start, end))
  const round = (value: number) => Math.round(value * 100) / 100
  return days
    .map(({ day, percent }, index) => {
      const x = round((daysBetween(start, day) / span) * 100)
      const y = round(100 - percent)
      return index === 0 ? `L${x} ${y}` : `H${x} V${y}`
    })
    .join(' ')
}
