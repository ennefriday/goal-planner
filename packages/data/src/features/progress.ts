import {
  addDays,
  barsOf,
  consistencyIn,
  type Day,
  type DayShare,
  daySharesOf,
  isUsedIn,
  keptIn,
  LONGEST_OCCASION,
  type Mark,
  marksOf,
  type Period,
  type Span,
  type Streak,
  soFar,
  streakOf,
  toCompareWith,
  type WeekStart,
  weekOf,
} from '@goalwren/domain'
import { allHabitRows, type Habit, type HabitRows, historyInUse } from '../history'
import type { Store } from '../store'
import type { Row } from '../tables'
import { bySort, type Category, live, type Place, placer } from '../tree'
import { doneIn } from './done'
import { hasAllHistory } from './habits'

/** Every block says which time it is about, and which day was today. */
interface About {
  span: Span
  today: Day
}

export interface DoneSummary extends About {
  total: number
  /** The same number of days of the week, month or year before. Null when the user wasn't there for all of it. */
  before: number | null
  bars: (Period & { value: number })[]
}

export interface YearWall extends About {
  weekStart: WeekStart
  /** The year that was chosen, or the last 53 weeks. */
  period: Period
  /** What there is to choose from: every habit that was part of it. */
  habits: (Place & { habit: Habit })[]
  /** The habit it is about. Null for all of them together. */
  chosen: (Place & { habit: Habit }) | null
  days: (DayShare & { mark: Mark | null })[]
}

export interface HabitProgress extends Place {
  habit: Habit
  /** Null with fewer than three planned days. */
  percent: number | null
}

export interface HabitsProgress extends About {
  /** All of them together, where a daily habit weighs more than a weekly one. */
  percent: number | null
  /** The best first. */
  habits: HabitProgress[]
}

export interface AreaShare {
  /** Null for what has no area, on a device that doesn't know Others yet. */
  area: Category | null
  value: number
}

const WEEKS_ON_THE_WALL = 53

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

/** Every habit that isn't in the trash. */
const habitsOf = async (store: Store, logs: Row<'habit_logs'>[]): Promise<HabitRows[]> =>
  allHabitRows(store.db, live(await store.db.habits.toArray()).sort(bySort), logs)

/** The same with the logs of a period, and archived ones up to the day they were archived. */
async function habitsIn(store: Store, { start, end }: Period): Promise<HabitRows[]> {
  // A week or month that ends in the period began before it.
  const period = { start: addDays(start, -LONGEST_OCCASION), end }
  const all = await habitsOf(store, await store.logs.between(await store.today(), period))
  return Promise.all(
    all.map(async (rows) => ({ ...rows, history: await historyInUse(store, rows) })),
  )
}

/** What Progress shows. How each number is counted is in docs/ANALYTICS.md. */
export function progress(store: Store) {
  const { db } = store
  const weekStartNow = async () => (await db.profiles.get(store.userId))?.weekStart ?? 'monday'

  return {
    /** False while a new device is still downloading. Numbers from half of the history would be wrong. */
    ready: (): Promise<boolean> => hasAllHistory(store),

    /** Takes every log into memory. Another month or year is then there at once. */
    readAhead: async (): Promise<void> => {
      await store.logs.all(await store.today())
    },

    /** How much was done, and when. */
    done: async (span: Span): Promise<DoneSummary> => {
      const [today, weekStart] = await Promise.all([store.today(), weekStartNow()])
      const now = soFar(span, today)
      const earlier = toCompareWith(span, today, weekStart)
      const isComparable = earlier !== null && (await firstDayOfUse(store)) <= earlier.start
      const start = isComparable ? earlier.start : span.start
      const days = now ? (await doneIn(store, { start, end: now.end })).map(({ day }) => day) : []
      const countIn = (period: Period) => days.filter((day) => within(period, day)).length
      return {
        span,
        today,
        total: countIn(span),
        before: isComparable ? countIn(earlier) : null,
        bars: barsOf(span, weekStart).map((bar) => ({ ...bar, value: countIn(bar) })),
      }
    },

    /** One tile a day, for all habits or for one. */
    year: async (span: Span, habitId?: string): Promise<YearWall> => {
      const [today, weekStart, place] = await Promise.all([
        store.today(),
        weekStartNow(),
        placer(db),
      ])
      const recent = addDays(weekOf(today, weekStart).start, -7 * (WEEKS_ON_THE_WALL - 1))
      const { start, end } = span.unit === 'year' ? span : { start: recent, end: today }
      const used = (await habitsIn(store, { start, end })).filter(({ history }) =>
        isUsedIn(history, { start, end }, today),
      )
      const habits = await Promise.all(
        used.map(async ({ habit }) => ({ habit, ...(await place(habit)) })),
      )
      const one = used.find(({ habit }) => habit.id === habitId)
      const histories = (one ? [one] : used).map(({ history }) => history)
      const marks = one && marksOf(one.history, start, end, today)
      return {
        span,
        today,
        weekStart,
        period: { start, end },
        habits,
        chosen: habits.find(({ habit }) => habit.id === one?.habit.id) ?? null,
        days: daySharesOf(histories, { start, end }, today).map((share, index) => ({
          ...share,
          mark: marks?.[index]?.mark ?? null,
        })),
      }
    },

    /** How much of its plan each habit kept. */
    habits: async (span: Span): Promise<HabitsProgress> => {
      const [today, place, all] = await Promise.all([
        store.today(),
        placer(db),
        habitsIn(store, span),
      ])
      const used = await Promise.all(
        all
          .filter(({ history }) => isUsedIn(history, span, today))
          .map(async ({ habit, history }) => ({
            habit,
            ...(await place(habit)),
            kept: keptIn(history, span, today),
          })),
      )
      return {
        span,
        today,
        percent: consistencyIn(used.map(({ kept }) => kept)),
        habits: used
          .map(({ kept, ...item }) => ({ ...item, percent: consistencyIn([kept]) }))
          .sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1)),
      }
    },

    /** The streak of every habit as of today, by its id. Apart from the rest, because no other week changes it. */
    streaks: async (): Promise<Map<string, Streak>> => {
      const today = await store.today()
      const all = await habitsOf(store, await store.logs.all(today))
      return new Map(all.map(({ habit, history }) => [habit.id, streakOf(history, today)]))
    },

    /** What was done, by life area, in the user's order. */
    areas: async (span: Span): Promise<About & { areas: AreaShare[] }> => {
      const all = await db.categories.toArray()
      // As they are themselves, whatever colour a goal in them has.
      const areaById = new Map(all.map((area) => [area.id, area]))
      // Without an area, an item is under Others, as in the forms.
      const others = live(all).find(({ isDefault, color }) => isDefault && color === 'others')
      const areas = new Map<string | null, AreaShare>()
      for (const item of await doneIn(store, span)) {
        const area = areaById.get(item.area?.id ?? '') ?? others ?? null
        const share = areas.get(area?.id ?? null) ?? { area, value: 0 }
        share.value++
        areas.set(area?.id ?? null, share)
      }
      const inOrder = [...areas.values()].sort(({ area: a }, { area: b }) =>
        a && b ? bySort(a, b) : Number(!a) - Number(!b),
      )
      return { span, today: await store.today(), areas: inOrder }
    },
  }
}
