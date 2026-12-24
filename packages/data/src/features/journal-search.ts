/** Search in the journal, on the device. Kept apart from the rest of search, because the journal can be locked. */
import type { Store } from '../store'
import { live } from '../tree'
import type { EntryWithTags, journal } from './journal'
import { extractOf, type Item, indexLoader, type Marked, mark } from './search'

/** Each one that is set narrows the result further. */
export interface EntryFilter {
  tagId?: string
  goalId?: string
  mood?: number
  kind?: 'daily' | 'reflection'
}

export interface FoundEntry extends EntryWithTags {
  /** The title, cut up so the matched words can be shown. Null without a title. */
  marks: Marked[] | null
  /** A short piece of the text around a match. Null when only the title or a tag matched. */
  extract: Marked[] | null
}

/** The best matches first. Without words to look for: every entry the filter lets through, the newest first. */
export type FindEntries = (words: string, filter?: EntryFilter) => FoundEntry[]

const passes = ({ entry, tags }: EntryWithTags, filter: EntryFilter) =>
  (!filter.tagId || tags.some((tag) => tag.id === filter.tagId)) &&
  (!filter.goalId || entry.goalId === filter.goalId) &&
  (!filter.mood || entry.mood === filter.mood) &&
  (!filter.kind || entry.kind === filter.kind)

export function journalSearch(
  store: Store,
  { withTags }: Pick<ReturnType<typeof journal>, 'withTags'>,
) {
  const load = indexLoader()
  return {
    /** Gets search ready, and returns it. Run it through `watch`, as `search.open`. */
    open: async (): Promise<FindEntries> => {
      const entries = live(await store.db.journal_entries.toArray())
      entries.sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt))
      const all = await withTags(entries)
      const index = await load()
      index.update(
        all.map(
          ({ entry, tags }): Item => ({
            key: entry.id,
            title: entry.title ?? '',
            texts: [entry.plainText ?? '', ...tags.map((tag) => tag.name)],
          }),
        ),
      )
      const byId = new Map(all.map((item) => [item.entry.id, item]))
      return (words, filter = {}) => {
        if (!words.trim()) {
          return all
            .filter((item) => passes(item, filter))
            .map((item) => ({
              ...item,
              marks: item.entry.title ? mark(item.entry.title, new Set()) : null,
              extract: null,
            }))
        }
        return index.search(words).flatMap(({ key, words: matched }) => {
          const item = byId.get(key)
          if (!item || !passes(item, filter)) return []
          const { title, plainText } = item.entry
          return {
            ...item,
            marks: title ? mark(title, matched) : null,
            extract: extractOf([plainText ?? ''], matched),
          }
        })
      }
    },
  }
}
