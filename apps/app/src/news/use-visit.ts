import type { Data, NewsItem } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { useLocation } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

interface Visit {
  /** When the list had last been opened before this visit. */
  before?: Promise<string | null>
  /** What it showed, so that coming back finds the same place at once. */
  items?: NewsItem[]
}

/** By entry of the browser's history: coming back to one is the same visit. Another account starts with none. */
const visits = new WeakMap<Data, Map<string, Visit>>()

function visitAt(key: string, data: Data): Visit {
  const mine = visits.get(data) ?? new Map<string, Visit>()
  visits.set(data, mine)
  const visit = mine.get(key) ?? {}
  mine.set(key, visit)
  return visit
}

/**
 * Marks the list as opened, and keeps what was new when this visit began. `since` is undefined until that is known,
 * and null for the first visit ever.
 */
export function useVisit(read: NewsItem[] | undefined) {
  const data = useData()
  const { news } = data
  const key = useLocation({ select: ({ state }) => state.__TSR_key ?? '' })
  const [visit] = useState(() => visitAt(key, data))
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
