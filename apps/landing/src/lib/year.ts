import type { Area } from '@goalwren/ui/areas'

export const DAYS = 365

/** The areas that the picture is made of. */
export type Hue = Exclude<Area, 'business' | 'others'>

/** The picture: a sun over hills, on a field of `n` by `m`. From the side it is only blocks. */
export function areaAt(x: number, y: number, n: number, m: number): Hue {
  const u = x / n
  const v = y / m
  const fromSun = Math.hypot(x - 0.68 * n + 0.5, y - 0.36 * m + 0.5)
  if (v > 0.86 + 0.05 * Math.sin(u * 4 + 4)) return 'spiritual'
  if (v > 0.74 + 0.06 * Math.sin(u * 7 + 2)) return 'personal'
  if (v > 0.6 + 0.08 * Math.sin(u * 5 + 0.5)) return 'financial'
  if (fromSun < 2.7) return 'education'
  if (fromSun < 4.1) return 'health'
  if (v > 0.5) return 'relationships'
  return v < 0.24 ? 'career' : 'mental'
}

/** The 31 days that were missed, spread over the year and the same each time. */
export const MISSED: ReadonlySet<number> = (() => {
  const missed = new Set<number>()
  for (let day = 7; missed.size < 31; day += 17) {
    day = (day * 7919 + 13) % DAYS
    while (missed.has(day)) day = (day + 1) % DAYS
    missed.add(day)
  }
  return missed
})()
