/** What Progress says about goals, tasks and moods. How each number is counted is in docs/ANALYTICS.md. */
import {
  addDays,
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
import { bySort, type Goal, live, type Place, placer } from '../tree'
import type { TimelineDay } from './goals'

export interface GoalOver extends Place {
  goal: Goal
  /** Its progress over the period, which starts later for a goal that is newer. Empty when it wasn't asked for. */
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
const runs = (goal: Goal) => OPEN.includes(goal.status) && !goal.archivedAt
const RESTING_PLANS = ['on_hold', 'completed', 'cancelled']

/**
 * The user's own day of many moments, without reading the setting again for each. Moments are kept by the server's
 * clock, so on a device whose clock is behind they can lie ahead. They count as today.
 */
export async function dayFinder(store: Store): Promise<(moment: string) => Day> {
  const today = await store.today()
  const dayEndsAt = (await store.db.profiles.get(store.userId))?.dayEndsAt ?? 0
  const timeZone = store.device.timeZone()
  return (moment) => {
    const day = dayOf(new Date(moment), timeZone, dayEndsAt)
    const isAhead = day > today
    return isAhead ? today : day
  }
}

export function progressWork(store: Store) {
  const { db } = store

  /** Without its line, because a year of many goals is thousands of rows, and few of them are on the screen. */
  const overPeriod = async (
    goal: Goal,
    period: Period,
    today: Day,
    toDay: (moment: string) => Day,
  ): Promise<Omit<GoalOver, 'area' | 'line'> | null> => {
    const { id } = goal
    const kept = db.goal_progress_days.where('[goalId+day]')
    const [last, before, first, history] = await Promise.all([
      kept.between([id, period.start], [id, period.end], true, true).last(),
      kept.between([id, ''], [id, period.start]).last(),
      kept.between([id, ''], [id, '\uffff']).first(),
      db.activity.where('[itemId+at]').between([id, ''], [id, '\uffff']).toArray(),
    ])
    const completedDay = goal.status === 'completed' && goal.completedAt && toDay(goal.completedAt)
    const completedOn =
      completedDay && completedDay >= period.start && completedDay <= period.end
        ? completedDay
        : null
    if (!completedOn) {
      // Nothing under it was ever done.
      if (goal.status === 'not_started') return null
      const changes = history
        .filter(({ action }) => GOAL_CHANGES.includes(action))
        .map(({ action, at }) => ({ day: toDay(at), to: action as GoalChange['to'] }))
      const added = toDay(goal.createdAt)
      const addedOn = first && first.day < added ? first.day : added
      // The goal itself knows best how it is now, and its history how it was.
      const isRunning = period.end === today && runs(goal)
      if (!isRunning && !wasInProgress(addedOn, changes, period)) return null
    }
    // Nothing is ever kept for a goal without steps.
    const moved = moveOver(live([before, last].filter((day) => day !== undefined)), period)?.moved
    const explain = moved !== undefined && moved < 0 && goal.progressMode === 'steps'
    return {
      goal,
      moved: moved ?? null,
      completedOn,
      added: explain ? await stepsAdded(id, period, toDay) : 0,
    }
  }

  const lineOver = async (goalId: string, period: Period): Promise<TimelineDay[]> => {
    const kept = db.goal_progress_days.where('[goalId+day]')
    const [inside, before] = await Promise.all([
      kept.between([goalId, period.start], [goalId, period.end], true, true).toArray(),
      kept.between([goalId, ''], [goalId, period.start]).last(),
    ])
    const days = live(before ? [before, ...inside] : inside)
    return (
      moveOver(
        days.map(({ day, percent }) => ({ day, percent })),
        period,
      )?.points ?? []
    )
  }

  /** From the goal's history, because reading all of its tasks takes too long. */
  const stepsAdded = async (id: string, { start, end }: Period, toDay: (at: string) => Day) => {
    const lines = await db.activity
      .where('[goalId+at]')
      // A day can begin a day earlier than in UTC.
      .between([id, addDays(start, -1)], [id, '\uffff'])
      .toArray()
    return lines.filter(({ action, itemType, at }) => {
      const day = toDay(at)
      const isStep = itemType === 'tasks' || itemType === 'milestones'
      return isStep && action === 'created' && start <= day && day <= end
    }).length
  }

  return {
    /**
     * The goals that were in progress. First what was completed, then what moved furthest. Only the first `lines` of
     * them come with their line.
     */
    goals: async (span: Span, lines = Number.POSITIVE_INFINITY): Promise<GoalOver[]> => {
      const today = await store.today()
      const period = soFar(span, today)
      if (!period) return []
      const toDay = await dayFinder(store)
      const place = await placer(db)
      const rows = live(await db.goals.toArray()).sort(bySort)
      const found = await Promise.all(rows.map((goal) => overPeriod(goal, period, today, toDay)))
      const sorted = found
        .filter((item) => item !== null)
        .sort(
          (a, b) =>
            Number(Boolean(b.completedOn)) - Number(Boolean(a.completedOn)) ||
            (b.moved ?? -101) - (a.moved ?? -101),
        )
      return Promise.all(
        sorted.map(async (item, index) => ({
          ...item,
          line: index < lines ? await lineOver(item.goal.id, period) : [],
          area: (await place({ goalId: item.goal.id })).area,
        })),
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
        .filter(({ goal }) => !goal || runs(goal))
        .sort((a, b) => a.day.localeCompare(b.day))
    },

    tasks: async (span: Span, weekStart: WeekStart): Promise<TaskCounts> => {
      const today = await store.today()
      const [rows, all, done, trashed, dated, late] = await Promise.all([
        db.tasks.where('completedDay').between(span.start, span.end, true, true).toArray(),
        db.tasks.toCollection().primaryKeys(),
        db.tasks.where('completedDay').above('').primaryKeys(),
        db.tasks.where('deletedAt').above('').primaryKeys(),
        db.tasks.where('[status+dueDate]').between(['todo', ''], ['todo', '\uffff']).primaryKeys(),
        db.tasks.where('[status+dueDate]').between(['todo', ''], ['todo', today]).primaryKeys(),
      ])
      const finished = live(rows).filter(({ status }) => status === 'done')
      const gone = new Set(trashed)
      // A few years hold thousands of tasks. The indexes know all but the open ones without a date, so only those
      // are read.
      const known = new Set([...done, ...trashed, ...dated])
      const rest = await db.tasks.bulkGet(all.filter((id) => !known.has(id)))
      const undated = rest.filter((task) => task?.status === 'todo')
      return {
        bars: barsOf(span, weekStart).map((bar) => ({
          ...bar,
          value: finished.filter(
            ({ completedDay }) =>
              completedDay && completedDay >= bar.start && completedDay <= bar.end,
          ).length,
        })),
        onTime: onTime(finished),
        open: dated.filter((id) => !gone.has(id)).length + undated.length,
        overdue: late.filter((id) => !gone.has(id)).length,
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
