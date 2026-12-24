import { barsOf, type Day, type Period, type Span, soFar, toCompareWith } from '@goalwren/domain'
import type { Store } from '../store'
import { doneIn } from './done'
import { hasAllHistory } from './habits'

export interface DoneSummary {
  span: Span
  today: Day
  total: number
  /** The same number of days of the week, month or year before. Null when the user wasn't there for all of it. */
  before: number | null
  bars: (Period & { value: number })[]
}

/** The first day of this account, or of what it holds. Nothing can be compared with the time before it. */
async function firstDayOfUse(store: Store): Promise<Day> {
  const { db } = store
  const [profile, schedules, log, task, run] = await Promise.all([
    db.profiles.get(store.userId),
    db.habit_schedules.toArray(),
    db.habit_logs.orderBy('day').first(),
    db.tasks.orderBy('completedDay').first(),
    db.routine_runs.orderBy('day').first(),
  ])
  const days = [
    profile ? await store.dayOf(profile.createdAt) : await store.today(),
    ...schedules.map(({ startsOn }) => startsOn),
    ...[log?.day, task?.completedDay, run?.day].filter((day) => day != null),
  ]
  return days.toSorted()[0] ?? ''
}

const within = ({ start, end }: Period, day: Day) => start <= day && day <= end

/** What the screen Progress shows. How each number is counted stands in docs/ANALYTICS.md. */
export const progress = (store: Store) => ({
  /** False while a new device is still downloading. Numbers from half of the history would be wrong. */
  ready: (): Promise<boolean> => hasAllHistory(store),

  done: async (span: Span): Promise<DoneSummary> => {
    const today = await store.today()
    const weekStart = (await store.db.profiles.get(store.userId))?.weekStart ?? 'monday'
    const now = soFar(span, today)
    const earlier = toCompareWith(span, today, weekStart)
    const isComparable = earlier !== null && (await firstDayOfUse(store)) <= earlier.start
    const from = isComparable ? earlier.start : span.start
    const days = now
      ? (await doneIn(store, { start: from, end: now.end })).map(({ day }) => day)
      : []
    const countIn = (period: Period) => days.filter((day) => within(period, day)).length
    return {
      span,
      today,
      total: countIn(span),
      before: isComparable ? countIn(earlier) : null,
      bars: barsOf(span, weekStart).map((bar) => ({ ...bar, value: countIn(bar) })),
    }
  },
})
