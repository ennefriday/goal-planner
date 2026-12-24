import {
  addDays,
  asksForDay,
  compareTasks,
  type Day,
  type DayGlance,
  daySharesOf,
  daysBetween,
  firstReminderLog,
  inTimeOrder,
  LATE_DAYS,
  lastPlannedDay,
  type Period,
} from '@goalwren/domain'
import type { Database } from '../db'
import { allHabitRows, type HabitRows, historyInUse } from '../history'
import type { Store } from '../store'
import type { Row, TableName } from '../tables'
import { bySort, type Category, type Goal, live, type Parented, type Place, placer } from '../tree'
import { type RoutineOnDay, routinesOn } from './routines'
import { checklistCounts, type TaskSummary } from './tasks'
import { type HabitOnDay, habitOn } from './today'

type Task = Row<'tasks'>
type Milestone = Row<'milestones'>

/** What a day of a month shows before it is opened. */
export interface DayOverview extends DayGlance {
  /** The life areas of the first things due on it, for its marks. Empty for a day that has passed. */
  marks: (Category | null)[]
}
const MOST_MARKS = 3

const TABLES_READ: TableName[] = [
  'profiles',
  'categories',
  'goals',
  'plans',
  'milestones',
  'tasks',
  'checklist_items',
  'habits',
  'habit_schedules',
  'habit_times',
  'habit_pauses',
  'habit_logs',
  'routines',
  'routine_steps',
  'routine_runs',
  'check_ins',
]

type Kinds = {
  task: TaskSummary
  milestone: Place & { milestone: Milestone }
  goal: Place & { goal: Goal }
  /** `canTick` on today and the two days before. */
  habit: Omit<HabitOnDay, 'streak'> & { canTick: boolean }
  /** `canRun` on the same days. */
  routine: Omit<RoutineOnDay, 'schedule'> & { canRun: boolean }
}
type ItemOf<K extends keyof Kinds> = { kind: K; id: string; time: string | null } & Kinds[K]
/** One line of a day. */
export type CalendarItem = { [K in keyof Kinds]: ItemOf<K> }[keyof Kinds]

export interface CalendarDay {
  day: Day
  /** Its habits, counted as docs/ANALYTICS.md says. */
  done: number
  planned: number
  checkIn: Row<'check_ins'> | null
  /** What has a time first, in order, then the rest. */
  items: CalendarItem[]
  /** The habits and routines of a day ahead, on their own because there is nothing to do about them yet. */
  ahead: CalendarItem[]
}

/**
 * Every habit as far as days from `from` to `to` need it. Its history begins no earlier, so nothing has to walk
 * through years of it.
 */
async function habitsBetween(store: Store, from: Day, to: Day): Promise<HabitRows[]> {
  const { db } = store
  const [habits, logs] = await Promise.all([
    db.habits.toArray(),
    db.habit_logs.where('day').between(from, to, true, true).toArray(),
  ])
  const all = await allHabitRows(db, live(habits).sort(bySort), logs)
  return Promise.all(
    all.map(async (rows) => {
      const history = await historyInUse(store, rows)
      const firstDay = history.firstDay < from ? from : history.firstDay
      return { ...rows, history: { ...history, firstDay } }
    }),
  )
}

const isIn = ({ start, end }: Period, day: Day | null): day is Day =>
  day !== null && day >= start && day <= end

/** Goals and milestones by their date. An open goal in the archive is not something to look out for. */
async function datesIn(db: Database, period: Period) {
  const [goals, milestones] = await Promise.all([db.goals.toArray(), db.milestones.toArray()])
  return {
    goals: live(goals)
      .filter(({ targetDate, status, archivedAt }) => {
        return (
          isIn(period, targetDate) && (archivedAt ? status === 'completed' : status !== 'cancelled')
        )
      })
      .sort(bySort),
    milestones: live(milestones)
      .filter(({ dueDate, status }) => isIn(period, dueDate) && status !== 'cancelled')
      .sort(bySort),
  }
}

const tasksDue = async (db: Database, status: Task['status'], { start, end }: Period) =>
  live(
    await db.tasks
      .where('[status+dueDate]')
      .between([status, start], [status, end], true, true)
      .toArray(),
  )

/** A task is on the day it is due, done or not. One without a date is on the day it was done. */
async function tasksIn(db: Database, period: Period): Promise<{ day: Day; task: Task }[]> {
  const [open, done, finished] = await Promise.all([
    tasksDue(db, 'todo', period),
    tasksDue(db, 'done', period),
    db.tasks.where('completedDay').between(period.start, period.end, true, true).toArray(),
  ])
  const undated = live(finished).filter(({ status, dueDate }) => status === 'done' && !dueDate)
  return [...open, ...done, ...undated]
    .sort(compareTasks)
    .map((task) => ({ task, day: task.dueDate ?? task.completedDay ?? '' }))
}

const groupBy = <T>(items: readonly T[], keyOf: (item: T) => string) => {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const key = keyOf(item)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }
  return (key: string) => groups.get(key) ?? []
}

export function calendar(store: Store) {
  const { db } = store

  /** Everything of one day. The habits come with their logs, also of the week or month around a recent day. */
  const contentsOf = async (
    day: Day,
    today: Day,
    habits: HabitRows[],
    place: Awaited<ReturnType<typeof placer>>,
  ) => {
    const ago = daysBetween(day, today)
    const isRecent = ago >= 0 && ago <= LATE_DAYS
    if (day > lastPlannedDay(today)) return []
    const onDay = habits.flatMap((rows) => {
      const found = habitOn(rows, day, day < today ? day : today, false)
      // A "3 times a week" habit is only on another day if it was done then.
      if (!found || found.state === 'paused') return []
      if (!isRecent && found.state === 'open' && !asksForDay(rows.history, day)) return []
      return [found]
    })
    const planned = await Promise.all(
      onDay.map(async ({ streak: _, ...item }): Promise<ItemOf<'habit'>> => {
        return {
          kind: 'habit',
          id: item.habit.id,
          time: ago > LATE_DAYS ? null : (item.times[0]?.time ?? null),
          ...item,
          ...(await place(item.habit)),
          period: isRecent ? item.period : null,
          canTick: isRecent && !item.habit.archivedAt,
        }
      }),
    )
    const routines =
      ago > LATE_DAYS ? await runsOn(day) : (await routinesOn(store, habits, day, today)).planned
    return [
      ...(await Promise.all(
        routines
          .filter(({ period }) => isRecent || !period)
          .map(async (item): Promise<ItemOf<'routine'>> => {
            const { routine, steps, complete, period } = item
            const { id, time } = routine
            const line = { kind: 'routine', id, routine, steps, complete, period } as const
            return {
              ...line,
              ...(await place(routine)),
              time: ago > LATE_DAYS ? null : time,
              canRun: isRecent,
            }
          }),
      )),
      ...planned,
    ]
  }

  /** The routines that were run on a day long ago. They don't keep their old days, so nothing else is known. */
  const runsOn = async (day: Day) => {
    const runs = live(await db.routine_runs.where('day').equals(day).toArray())
    const routines = await db.routines.bulkGet(runs.map(({ routineId }) => routineId))
    return runs.flatMap(({ completedAt }, index) => {
      const routine = routines[index]
      if (!routine || routine.deletedAt || !completedAt) return []
      return [{ routine, steps: [], complete: true, period: null }]
    })
  }

  /** All reads in one go. Each on its own would cost a slow phone a few milliseconds more. */
  const together = <T>(read: () => Promise<T>): Promise<T> => db.transaction('r', TABLES_READ, read)

  return {
    /** One for each day of a week or month: how its habits went, and how much is due. */
    overview: (period: Period): Promise<DayOverview[]> =>
      together(async () => {
        const { start, end } = period
        const today = await store.today()
        const limit = lastPlannedDay(today)
        const [habits, tasks, { goals, milestones }] = await Promise.all([
          habitsBetween(store, start, end),
          tasksDue(db, 'todo', period),
          datesIn(db, period),
        ])
        const histories = habits.map(({ history }) => history)
        const tasksOn = groupBy(tasks.sort(compareTasks), ({ dueDate }) => dueDate ?? '')
        const goalsOn = groupBy(
          goals.filter(({ status }) => status !== 'completed'),
          ({ targetDate }) => targetDate ?? '',
        )
        const milestonesOn = groupBy(
          milestones.filter(({ status }) => status !== 'completed'),
          ({ dueDate }) => dueDate ?? '',
        )
        const place = await placer(db)
        return Promise.all(
          daySharesOf(histories, period, today).map(async (share): Promise<DayOverview> => {
            const { day } = share
            const due = { goals: goalsOn(day), milestones: milestonesOn(day), tasks: tasksOn(day) }
            const first = [
              ...due.goals.map(({ id }) => ({ goalId: id })),
              ...due.milestones,
              ...due.tasks,
            ].slice(0, day < today ? 0 : MOST_MARKS)
            const places = await Promise.all(first.map(place))
            return {
              ...share,
              due: {
                tasks: due.tasks.length,
                milestones: due.milestones.length,
                goals: due.goals.length,
              },
              habitsAhead:
                day > today && day <= limit
                  ? histories.filter((history) => asksForDay(history, day)).length
                  : 0,
              marks: places.map(({ area }) => area),
            }
          }),
        )
      }),

    /** Everything on each day of a period, for one day or a week. */
    days: (period: Period): Promise<CalendarDay[]> =>
      together(async () => {
        const { start, end } = period
        const today = await store.today()
        // Weeks and months only count on recent days, and they may have begun before the period.
        const isRecent = end >= addDays(today, -LATE_DAYS) && start <= today
        const from = isRecent ? [start, firstReminderLog(today)].toSorted()[0] : start
        const [habits, tasks, dates, checkIns, place] = await Promise.all([
          habitsBetween(store, from ?? start, end),
          tasksIn(db, period),
          datesIn(db, period),
          db.check_ins.where('day').between(start, end, true, true).toArray(),
          placer(db),
        ])
        const counts = await checklistCounts(
          db,
          tasks.map(({ task }) => task.id),
        )
        const shares = daySharesOf(
          habits.map(({ history }) => history),
          period,
          today,
        )
        const placed = async (row: Parented & { id: string }) => ({
          id: row.id,
          time: null,
          ...(await place(row)),
        })
        return Promise.all(
          shares.map(async ({ day, done, planned }): Promise<CalendarDay> => {
            const repeating = inTimeOrder(
              await contentsOf(day, today, habits, place),
              ({ time }) => time,
            )
            const dated = await Promise.all<CalendarItem>([
              ...dates.goals
                .filter(({ targetDate }) => targetDate === day)
                .map(async (goal) => {
                  const { area } = await place({ goalId: goal.id })
                  return { kind: 'goal' as const, id: goal.id, time: null, goal, area }
                }),
              ...dates.milestones
                .filter(({ dueDate }) => dueDate === day)
                .map(async (milestone) => ({
                  kind: 'milestone' as const,
                  milestone,
                  ...(await placed(milestone)),
                })),
              ...tasks
                .filter((item) => item.day === day)
                .map(async ({ task }) => ({
                  kind: 'task' as const,
                  task,
                  checklist: counts.get(task.id) ?? { done: 0, total: 0 },
                  ...(await placed(task)),
                  time: task.dueDate === day ? task.dueTime : null,
                })),
            ])
            const isAhead = day > today
            return {
              day,
              done,
              planned,
              checkIn: live(checkIns).find((row) => row.day === day) ?? null,
              items: inTimeOrder(isAhead ? dated : [...dated, ...repeating], ({ time }) => time),
              ahead: isAhead ? repeating : [],
            }
          }),
        )
      }),
  }
}
