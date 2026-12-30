/** Which copies stay: the last 14 nights, and the first copy of this month and of the two before it. */

const NIGHTS = 14
const MONTHS = 3

/** A copy is named after its moment, in UTC. So the names sort by time, and two on one day don't meet. */
export const nameFor = (moment: Date): string =>
  `goalwren-${moment.toISOString().slice(0, 16).replace(':', '')}Z.tar.gz.age`

export const isCopy = (name: string): boolean =>
  /^goalwren-\d{4}-\d\d-\d\dT\d{4}Z\.tar\.gz\.age$/.test(name)

const dayOf = (name: string) => name.slice(9, 19)
const monthOf = (name: string) => name.slice(9, 16)

/**
 * The copies to keep, oldest first. Nothing from before the oldest of the three months stays, so what a user deleted is
 * gone from every copy within three months. Nights are counted, not days, so a week of failures costs no copy.
 */
export function kept(names: string[], tonight: Date): string[] {
  const oldest = new Date(Date.UTC(tonight.getUTCFullYear(), tonight.getUTCMonth() - MONTHS + 1))
    .toISOString()
    .slice(0, 7)
  const sorted = [...new Set(names)].filter((name) => monthOf(name) >= oldest).sort()
  const nights = new Set([...new Set(sorted.map(dayOf))].slice(-NIGHTS))
  const firsts = new Set(
    [...new Set(sorted.map(monthOf))].map((month) =>
      sorted.find((name) => monthOf(name) === month),
    ),
  )
  return sorted.filter((name) => nights.has(dayOf(name)) || firsts.has(name))
}
