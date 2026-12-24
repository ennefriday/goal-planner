import type { NewsItem } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { useLocation } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

interface Visit {
  /** When the list had last been opened before this visit. */
  before?: Promise<string | null>
  /** What it showed, so that coming back finds the same place at once. */
  items?: NewsItem[]
}

/** By entry of the browser's history: coming back to one is the same visit. */
const visits = new Map<string, Visit>()

/**
 * Marks the list as opened, and keeps what was new when this visit began. `since` is undefined until that is known,
 * and null for the first visit ever.
 */
export function useVisit(read: NewsItem[] | undefined) {
  const { news } = useData()
  const key = useLocation({ select: ({ state }) => state.__TSR_key ?? '' })
  const [visit] = useState(() => {
    const known = visits.get(key) ?? {}
    visits.set(key, known)
    return known
  })
  const [since, setSince] = useState<string | null>()
  if (read) visit.items = read

  // Again for what arrives while the list is open, so that Today has no dot for what was seen here.
  const newest = read && (read[0]?.id ?? '')
  useEffect(() => {
    if (newest === undefined) return
    const seen = news.seen()
    visit.before ??= seen
    Promise.all([visit.before, seen]).then(
      ([before]) => setSince(before),
      (error) => console.error('News', error),
    )
  }, [news, visit, newest])

  return { items: read ?? visit.items, since }
}
