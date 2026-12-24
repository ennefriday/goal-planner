import type { Day } from './day'

export interface AroundToday<T> {
  /** Due before today, earliest first. */
  before: T[]
  /** Due today or later, earliest first. */
  ahead: T[]
  undated: T[]
}

/** Sorts things by date around today. Things on the same day keep their order. */
export function aroundToday<T>(
  items: readonly T[],
  dayOf: (item: T) => Day | null,
  today: Day,
): AroundToday<T> {
  const day = (item: T) => dayOf(item) ?? ''
  const dated = items.filter(dayOf).toSorted((a, b) => day(a).localeCompare(day(b)))
  return {
    before: dated.filter((item) => day(item) < today),
    ahead: dated.filter((item) => day(item) >= today),
    undated: items.filter((item) => !dayOf(item)),
  }
}
