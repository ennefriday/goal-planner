import type { EntryFilter } from '@goalwren/data'

type Search = Record<string, unknown>

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined)

// What makes no sense must be undefined: if it were left out, the router would pass on the address as it was.

export function moodIn(search: Search): { mood?: number | undefined } {
  const mood = Number(search.mood)
  return { mood: Number.isInteger(mood) && mood >= 1 && mood <= 5 ? mood : undefined }
}

/** The filter in the address, so that coming back from an entry finds it again. */
export function filterIn(search: Search): EntryFilter {
  const { tagId, goalId, kind } = search
  return {
    tagId: text(tagId),
    goalId: text(goalId),
    kind: kind === 'daily' || kind === 'reflection' ? kind : undefined,
    ...moodIn(search),
  }
}
