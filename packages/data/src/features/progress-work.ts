/** What Progress says about goals, tasks and moods. How each number is counted is in docs/ANALYTICS.md. */
import {
  barsOf,
  type Day,
  dayOf,
  daysCheckedIn,
  GOAL_CHANGES,
  type GoalChange,
  moveOver,
  onTime,
  type Period,
  type Span,
  soFar,
  type WeekStart,
  wasInProgress,
} from '@goalwren/domain'
import type { Store } from '../store'
import { bySort, type Goal, live, type Place, placer, progressOf, workUnder } from '../tree'
import type { TimelineDay } from './goals'

export interface GoalOver extends Place {
  goal: Goal
  /** Its progress over the period, which starts later for a goal that is newer. */
  line: TimelineDay[]
  /** The last value less the one the period started with. Null for "No steps yet". */
  moved: number | null
  /** Set when it was completed in this period. */
  completedOn: Day | null
  /** Steps that were added in the period. Only counted when progress went down, because they explain it. */
  added: number
}

export interface ComingUp extends Place {
  type: 'goal' | 'milestone'
  id: string
  title: string
  day: Day
}

export interface TaskCounts {
  /** How many were finished in each part of the period. */
  bars: (Period & { value: number })[]
  onTime: { count: number; of: number }
  /** As they are now, whatever the period is. */
  open: number
  overdue: number
}

export interface Moods {
  days: { day: Day; mood: number }[]
  /** Days with a check-in, of those that have ended. */
  checkedIn: { count: number; of: number }
}

/** Goals and milestones that are still to be done. */
const OPEN = ['not_started', 'in_progress']
const RESTING_PLANS = ['on_hold', 'completed', 'cancelled']

export function progressWork(store: Store) {
  const { db } = store

  /** The user's own day of many moments, without reading the setting again for each. */
  const days = async () => {
    const dayEndsAt = (await db.profiles.get(store.userId))?.dayEndsAt ?? 0
    const timeZone = store.device.timeZone()
    return (moment: string): Day => dayOf(new Date(moment), timeZone, dayEndsAt)
  }

  const overPeriod = async (
    goal: Goal,
    period: Period,
    today: Day,
    toDay: (moment: string) => Day,
  ): Promise<Omit<GoalOver, 'area'> | null> => {
    const { id } = goal
    const kept = db.goal_progress_days.where('[goalId+day]')
    const [inside, before, first, history] = await Promise.all([
      kept.between([id, period.start], [id, period.end], true, true).toArray(),
      kept.between([id, ''], [id, period.start]).last(),
      kept.between([id, ''], [id, '\uffff']).first(),
      db.activity.where('[itemId+at]').between([id, ''], [id, '\uffff']).toArray(),
    ])
    const completedDay = goal.status === 'completed' && goal.completedAt && toDay(goal.completedAt)
    const completedOn =
      completedDay && completedDay >= period.start && completedDay <= period.end
        ? completedDay
        : null
    const changes = history
      .filter(({ action }) => GOAL_CHANGES.includes(action))
      .map(({ action, at }) => ({ day: toDay(at), to: action as GoalChange['to'] }))
    const added = toDay(goal.createdAt)
    const addedOn = first && first.day < added ? first.day : added
    if (!completedOn) {
      // Nothing under it was ever done.
      if (goal.status === 'not_started') return null
      if (!wasInProgress(addedOn, changes, period)) return null
    }

    const line = live(before ? [before, ...inside] : inside).map(({ day, percent }) => ({
      day,
      percent,
    }))
    if (period.end === today) {
      // As the goal's own page says it now, also right after two devices were put together.
      const percent = await progressOf(db, goal)
      if (percent === null) return { goal, line: [], moved: null, completedOn, added: 0 }
      if (line.at(-1)?.day === today) line.pop()
      line.push({ day: today, percent })
    }
    const over = moveOver(line, period)
    const moved = over?.moved ?? null
    return {
      goal,
      line: over?.points ?? [],
      moved,
      completedOn,
      added:
        moved !== null && moved < 0 && goal.progressMode === 'steps'
          ? await stepsAdded(id, period, toDay)
          : 0,
    }
  }

  const stepsAdded = async (goalId: string, { start, end }: Period, toDay: (at: string) => Day) => {
    const { milestones, tasks } = await workUnder(db, 'goals', goalId)
    return live([...milestones, ...tasks]).filter(({ status, createdAt }) => {
      const day = toDay(createdAt)
      return status !== 'cancelled' && day >= start && day <= end
    }).length
  }

  return {
    /** The goals that were in progress. First what was completed, then what moved furthest. */
    goals: async (span: Span): Promise<GoalOver[]> => {
      const today = await store.today()
      const period = soFar(span, today)
      if (!period) return []
      const toDay = await days()
      const place = await placer(db)
      const rows = live(await db.goals.toArray()).sort(bySort)
      const found = await Promise.all(
        rows.map(async (goal) => {
          const over = await overPeriod(goal, period, today, toDay)
          return over && { ...over, area: (await place({ goalId: goal.id })).area }
        }),
      )
      return found
        .filter((item) => item !== null)
        .sort(
          (a, b) =>
            Number(Boolean(b.completedOn)) - Number(Boolean(a.completedOn)) ||
            (b.moved ?? -101) - (a.moved ?? -101),
        )
    },

    /** Due dates of goals and milestones that are still open, soonest first, with what is late on top. */
    comingUp: async (): Promise<ComingUp[]> => {
      const place = await placer(db)
      const [goals, milestones, plans] = await Promise.all([
        db.goals.toArray(),
        db.milestones.toArray(),
        db.plans.toArray(),
      ])
      const runs = (goal: Goal | null) =>
        goal === null || (OPEN.includes(goal.status) && !goal.archivedAt)
      const resting = new Set(
        live(plans)
          .filter(({ status }) => RESTING_PLANS.includes(status))
          .map(({ id }) => id),
      )
      const dated = [
        ...live(goals)
          .filter(runs)
          .map(({ id, title, targetDate }) => ({
            type: 'goal' as const,
            id,
            title,
            day: targetDate,
            parent: { goalId: id },
          })),
        ...live(milestones)
          .filter(({ status, planId }) => OPEN.includes(status) && !resting.has(planId ?? ''))
          .map(({ id, title, dueDate, goalId, planId }) => ({
            type: 'milestone' as const,
            id,
            title,
            day: dueDate,
            parent: { goalId, planId },
          })),
      ]
      const all = await Promise.all(
        dated.map(async ({ day, parent, ...item }) =>
          day ? [{ ...item, day, ...(await place(parent)) }] : [],
        ),
      )
      return all
        .flat()
        .filter(({ goal }) => runs(goal))
        .sort((a, b) => a.day.localeCompare(b.day))
    },

    tasks: async (span: Span, weekStart: WeekStart): Promise<TaskCounts> => {
      const today = await store.today()
      const [rows, all, done, late] = await Promise.all([
        db.tasks.where('completedDay').between(span.start, span.end, true, true).toArray(),
        db.tasks.toCollection().primaryKeys(),
        db.tasks.where('completedDay').above('').primaryKeys(),
        db.tasks.where('[status+dueDate]').between(['todo', ''], ['todo', today]).toArray(),
      ])
      const finished = live(rows).filter(({ status }) => status === 'done')
      // Most tasks of a few years are finished, so only the others are read.
      const isDone = new Set(done)
      const rest = await db.tasks.bulkGet(all.filter((id) => !isDone.has(id)))
      return {
        bars: barsOf(span, weekStart).map((bar) => ({
          ...bar,
          value: finished.filter(
            ({ completedDay }) =>
              completedDay && completedDay >= bar.start && completedDay <= bar.end,
          ).length,
        })),
        onTime: onTime(finished),
        open: rest.filter((task) => task?.status === 'todo' && !task.deletedAt).length,
        overdue: live(late).length,
      }
    },

    /** Null before the very first check-in. */
    moods: async (span: Span): Promise<Moods | null> => {
      const today = await store.today()
      const [rows, first] = await Promise.all([
        db.check_ins.where('day').between(span.start, span.end, true, true).toArray(),
        db.check_ins
          .orderBy('day')
          .filter(({ mood, deletedAt }) => mood !== null && !deletedAt)
          .first(),
      ])
      if (!first) return null
      const moods = live(rows).flatMap(({ day, mood }) => (mood === null ? [] : [{ day, mood }]))
      return {
        days: moods,
        checkedIn: daysCheckedIn(
          moods.map(({ day }) => day),
          span,
          first.day,
          today,
        ),
      }
    },
  }
}
