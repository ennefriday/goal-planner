/** The bell's list, worked out from what is stored. Only the moment it was last opened is kept, on the profile. */
import {
  type Day,
  dayBeginsAt,
  deadlineNewsDay,
  isNewNews,
  newsSinceDay,
  partOfDay,
  reviewNewsAt,
  type Span,
  weekToReview,
} from '@goalwren/domain'
import type { Store } from '../store'
import { type Category, live, placer } from '../tree'
import { type Badge, badgeOf } from './badges'
import { hasAllHistory } from './habits'
import { journal } from './journal'
import { profile } from './profile'
import { dayFinder, progressWork } from './progress-work'
import { review } from './review'

interface Item {
  /** The same on every device and on every reading. */
  id: string
  /** The moment it became news. */
  at: string
  /** The user's own day of that moment. */
  day: Day
}

/** A goal or milestone. */
interface Step {
  type: 'goal' | 'milestone'
  itemId: string
  title: string
  area: Category | null
}

export type NewsItem = Item &
  (
    | { kind: 'badge'; badge: Badge }
    | ({ kind: 'completed' } & Step)
    | ({ kind: 'deadline'; due: Day } & Step)
    | { kind: 'review'; week: Span }
    /** An entry whose text was changed on two devices. The title is the journal's: the lock hides it. */
    | { kind: 'journal'; entryId: string; title: string | null }
  )

export function news(store: Store) {
  const { db } = store

  /** The days the list covers, and the user's way of counting them. */
  const span = async () => {
    const today = await store.today()
    const dayEndsAt = (await db.profiles.get(store.userId))?.dayEndsAt ?? 0
    const timeZone = store.device.timeZone()
    return {
      today,
      since: newsSinceDay(today),
      timeZone,
      toDay: await dayFinder(store),
      begins: (day: Day) => dayBeginsAt(day, dayEndsAt, timeZone).toISOString(),
    }
  }
  type Days = Awaited<ReturnType<typeof span>>

  const badgesIn = async (): Promise<NewsItem[]> =>
    (await db.badges_earned.toArray()).flatMap((row) =>
      badgeOf(row).map((badge) => ({
        kind: 'badge' as const,
        id: `badge:${badge.key}`,
        at: row.createdAt,
        day: badge.earnedOn,
        badge,
      })),
    )

  const completedIn = async ({ toDay, since }: Days): Promise<NewsItem[]> => {
    const place = await placer(db)
    const [goals, milestones] = await Promise.all([db.goals.toArray(), db.milestones.toArray()])
    const all = [
      ...live(goals).map((row) => ({ type: 'goal' as const, row, parent: { goalId: row.id } })),
      ...live(milestones).map((row) => ({ type: 'milestone' as const, row, parent: row })),
    ]
    const found = all.flatMap(({ type, row, parent }) => {
      const { status, completedAt: at } = row
      if (status !== 'completed' || !at) return []
      const day = toDay(at)
      return day >= since ? [{ type, row, parent, at, day }] : []
    })
    return Promise.all(
      found.map(async ({ type, row, parent, at, day }) => ({
        kind: 'completed' as const,
        id: `completed:${row.id}`,
        at,
        day,
        type,
        itemId: row.id,
        title: row.title,
        area: (await place(parent)).area,
      })),
    )
  }

  /** What is open and dated is `comingUp`'s to say, as on Progress and in the week's look back. */
  const deadlinesIn = async ({ today, since, toDay, begins }: Days): Promise<NewsItem[]> => {
    const items = await Promise.all(
      (await progressWork(store).comingUp()).map(async ({ type, id, title, day: due, area }) => {
        const row = await db[type === 'goal' ? 'goals' : 'milestones'].get(id)
        if (!row) return []
        const made = toDay(row.createdAt)
        const day = deadlineNewsDay(type, due, today, made > since ? made : since)
        if (!day) return []
        const item: NewsItem = {
          kind: 'deadline',
          id: `deadline:${id}:${day}`,
          at: begins(day),
          day,
          type,
          itemId: id,
          title,
          area,
          due,
        }
        return [item]
      }),
    )
    return items.flat()
  }

  const conflictsIn = async ({ toDay }: Days): Promise<NewsItem[]> => {
    const copies = live(await db.journal_entries.where('conflictOf').above('').toArray())
    const oneEach = new Map(copies.map((copy) => [copy.conflictOf, copy.id]))
    const items = await Promise.all(
      [...oneEach].map(async ([root, copy]) => {
        const versions = await journal(store).versions(copy)
        if (versions.length < 2) return []
        const open = versions.find(({ id }) => id === root) ?? versions[0]
        if (!open) return []
        const at = versions
          .filter(({ conflictOf }) => conflictOf)
          .map(({ createdAt }) => createdAt)
          .sort((a, b) => Date.parse(a) - Date.parse(b))
          .at(-1) as string
        const item: NewsItem = {
          kind: 'journal',
          id: `journal:${root}`,
          at,
          day: toDay(at),
          entryId: open.id,
          title: open.title?.trim() || null,
        }
        return [item]
      }),
    )
    return items.flat()
  }

  /** The week that can still be looked back on. */
  const reviewIn = async ({ today, timeZone }: Days): Promise<NewsItem[]> => {
    const weekStart = (await db.profiles.get(store.userId))?.weekStart ?? 'monday'
    const part = partOfDay(today, new Date(store.device.now()), timeZone)
    const week = weekToReview(today, part, weekStart)
    if (!week || !(await review(store).summary(week))) return []
    const at = reviewNewsAt(week.end, timeZone).toISOString()
    return [{ kind: 'review', id: `review:${week.start}`, at, day: week.end, week }]
  }

  const inSpan = (items: NewsItem[], { since, today }: Days) =>
    items.filter(({ day }) => since <= day && day <= today)

  /** The last 30 days, newest first. */
  const list = async (): Promise<NewsItem[]> => {
    const days = await span()
    const found = await Promise.all(
      [badgesIn, completedIn, deadlinesIn, conflictsIn, reviewIn].map((read) => read(days)),
    )
    return inSpan(found.flat(), days).sort(
      (a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id),
    )
  }

  return {
    list,

    /**
     * Is there anything newer than the last look? Never while a new device still downloads, when that moment may not
     * be here yet.
     */
    unseen: async (): Promise<boolean> => {
      if (!(await hasAllHistory(store))) return false
      const days = await span()
      const seenAt = (await profile(store).get()).newsSeenAt
      // The week is last because it takes the most reading.
      for (const read of [badgesIn, completedIn, deadlinesIn, conflictsIn, reviewIn]) {
        const items = inSpan(await read(days), days)
        if (items.some((item) => isNewNews(item, seenAt, days.today))) return true
      }
      return false
    },

    /** The list was opened. Returns when that was the last time before, to mark what is new since then. */
    seen: async (): Promise<string | null> => {
      const before = (await profile(store).get()).newsSeenAt
      if (!(await hasAllHistory(store))) return before
      const offset = (await db.state.get('sync'))?.offset ?? 0
      // Never earlier than what is on the list, also when this device's clock is off.
      const newest = Date.parse((await list())[0]?.at ?? '') || 0
      const now = Math.max(store.device.now() + offset, newest)
      await profile(store).update({ newsSeenAt: new Date(now).toISOString() })
      return before
    },
  }
}
