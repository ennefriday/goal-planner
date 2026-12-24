import type { EntryFilter } from '@goalwren/data'

type Search = Record<string, unknown>

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined)

export function moodIn(search: Search): { mood?: number } {
  const mood = Number(search.mood)
  return Number.isInteger(mood) && mood >= 1 && mood <= 5 ? { mood } : {}
}

/** The filter in the address, so that coming back from an entry finds it again. */
export function filterIn(search: Search): EntryFilter {
  const { tagId, goalId, kind } = search
  const filter: EntryFilter = {
    tagId: text(tagId),
    goalId: text(goalId),
    kind: kind === 'daily' || kind === 'reflection' ? kind : undefined,
    ...moodIn(search),
  }
  return Object.fromEntries(Object.entries(filter).filter(([, value]) => value !== undefined))
}
