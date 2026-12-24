/** The look back at a week. It keeps nothing: every part is read from what is stored (docs/ANALYTICS.md). */
import {
  bestHabit,
  type Day,
  isQuiet,
  isWorthReview,
  keptInWeek,
  type Span,
  stepSpan,
} from '@goalwren/domain'
import { allHabitRows, type Habit } from '../history'
import type { Store } from '../store'
import { type Category, live, type Place, placer } from '../tree'
import { type DoneItem, doneIn } from './done'
import { hasAllHistory } from './habits'
import { dayFinder, progressWork } from './progress-work'

export interface WeekSummary {
  week: Span
  done: DoneItem[]
}

export interface DueItem {
  type: 'goal' | 'milestone' | 'task'
  id: string
  title: string
  day: Day
  area: Category | null
}

export interface WeekReview extends WeekSummary {
  today: Day
  /** So little was done that it is told by name. These are the names, each once. */
  quiet: string[] | null
  /** Goals and milestones that were completed. */
  reached: Omit<DueItem, 'day'>[]
  /** The habit that went best, with the days it was done on. */
  best: { habit: Habit; area: Category | null; days: Day[]; all: boolean } | null
  /** In the user's own words, so the journal lock hides them. */
  wins: { day: Day; win: string }[]
  /** Due in the week after, from today on. What is late is not mentioned here. */
  next: DueItem[]
}

/**
 * The first day on which something was done, or that has a check-in. Null when there is none, and while a new device is
 * still downloading.
 */
export async function firstUse(store: Store): Promise<Day | null> {
  const { db } = store
  if (!(await hasAllHistory(store))) return null
  const [log, task, checkIn] = await Promise.all([
    db.habit_logs.orderBy('day').first(),
    db.tasks.orderBy('completedDay').first(),
    db.check_ins.orderBy('day').first(),
  ])
  const days = [log?.day, task?.completedDay, checkIn?.day].filter((day) => day != null)
  return days.toSorted()[0] ?? null
}

export function review(store: Store) {
  const { db } = store

  /** Null when there is nothing to look back on: someone has just begun, or a new device is still downloading. */
  const summary = async (week: Span): Promise<WeekSummary | null> => {
    if (!isWorthReview(await firstUse(store), week)) return null
    return { week, done: await doneIn(store, week) }
  }

  const nameOf = async ({ kind, id }: DoneItem): Promise<string> => {
    if (kind === 'task') return (await db.tasks.get(id))?.title ?? ''
    return (await db[kind === 'habit' ? 'habits' : 'routines'].get(id))?.name ?? ''
  }

  const reachedIn = async ({ start, end }: Span, place: Placer) => {
    const toDay = await dayFinder(store)
    const inWeek = ({ status, completedAt }: { status: string; completedAt: string | null }) => {
      if (status !== 'completed' || !completedAt) return false
      const day = toDay(completedAt)
      return start <= day && day <= end
    }
    const goals = live(await db.goals.toArray()).filter(inWeek)
    const milestones = live(await db.milestones.toArray()).filter(inWeek)
    return Promise.all([
      ...goals.map(async ({ id, title }) => ({
        type: 'goal' as const,
        id,
        title,
        area: (await place({ goalId: id })).area,
      })),
      ...milestones.map(async (row) => ({
        type: 'milestone' as const,
        id: row.id,
        title: row.title,
        area: (await place(row)).area,
      })),
    ])
  }

  const bestIn = async (week: Span, today: Day, place: Placer): Promise<WeekReview['best']> => {
    const habits = live(await db.habits.toArray())
    const rows = await allHabitRows(db, habits, await store.logs.all(today))
    const best = bestHabit(
      rows.map(({ habit, history }) => ({
        habit,
        days: history.logs
          .filter(({ day, done }) => done && week.start <= day && day <= week.end)
          .map(({ day }) => day)
          .sort(),
        ...keptInWeek(history, week, today),
      })),
    )
    if (!best) return null
    const { habit, days, done, asked } = best
    return { habit, days, all: done >= asked, area: (await place(habit)).area }
  }

  const dueIn = async ({ start, end }: Span, today: Day, place: Placer): Promise<DueItem[]> => {
    const from = start < today ? today : start
    const tasks = await db.tasks
      .where('[status+dueDate]')
      .between(['todo', from], ['todo', end], true, true)
      .toArray()
    const goals = (await progressWork(store).comingUp()).filter(
      ({ day }) => from <= day && day <= end,
    )
    const all = [
      ...goals.map(({ type, id, title, day, area }) => ({ type, id, title, day, area })),
      ...(await Promise.all(
        live(tasks).map(async (task) => ({
          type: 'task' as const,
          id: task.id,
          title: task.title,
          day: task.dueDate ?? '',
          area: (await place(task)).area,
        })),
      )),
    ]
    return all.sort((a, b) => a.day.localeCompare(b.day))
  }

  return {
    summary,

    /** Everything the look back shows, read at once so its parts always agree. */
    get: async (week: Span): Promise<WeekReview | null> => {
      const found = await summary(week)
      if (!found) return null
      const today = await store.today()
      const weekStart = (await db.profiles.get(store.userId))?.weekStart ?? 'monday'
      const place = await placer(db)
      const { done } = found
      const reached = await reachedIn(week, place)
      const quiet = isQuiet(done.length) && reached.length === 0
      const checkIns = await db.check_ins
        .where('day')
        .between(week.start, week.end, true, true)
        .toArray()
      return {
        ...found,
        today,
        quiet: quiet ? [...new Set(await Promise.all(done.map(nameOf)))] : null,
        reached,
        best: quiet ? null : await bestIn(week, today, place),
        wins: live(checkIns).flatMap(({ day, win }) => (win?.trim() ? [{ day, win }] : [])),
        next: await dueIn(stepSpan(week, 1, weekStart), today, place),
      }
    },
  }
}

type Placer = (item: Parameters<Awaited<ReturnType<typeof placer>>>[0]) => Promise<Place>
