import type { CalendarItem } from '@goalwren/data'
import { amountWords, type Day, timeWords } from '@goalwren/domain'
import { progressWords } from '../routines/words'
import { whenWords } from '../tasks/words'

export const nameOf = (item: CalendarItem): string => {
  switch (item.kind) {
    case 'task':
      return item.task.title
    case 'habit':
      return item.habit.name
    case 'routine':
      return item.routine.name
    case 'milestone':
      return item.milestone.title
    case 'goal':
      return item.goal.title
  }
}

export const isDone = (item: CalendarItem): boolean => {
  switch (item.kind) {
    case 'task':
      return item.task.status === 'done'
    case 'habit':
      return item.state === 'done'
    case 'routine':
      return item.complete
    case 'milestone':
      return item.milestone.status === 'completed'
    case 'goal':
      return item.goal.status === 'completed'
  }
}

/** Still open although its day is over. A habit is never late, only done or not. */
export const isLate = (item: CalendarItem, day: Day, today: Day): boolean =>
  day < today && !isDone(item) && ['task', 'milestone', 'goal'].includes(item.kind)

/** The small line under a name, without its time: only what the item really has. */
export function factsOf(item: CalendarItem, day: Day, today: Day): string[] {
  const facts: (string | null | false)[] = []
  switch (item.kind) {
    case 'task': {
      const { task, checklist } = item
      const elsewhere = task.status === 'done' && task.completedDay && task.completedDay !== day
      facts.push(elsewhere ? whenWords(task, today) : null)
      facts.push(checklist.total > 0 && `${checklist.done} of ${checklist.total}`)
      break
    }
    case 'habit': {
      const { habit, amount, targetAmount, period, canTick, state } = item
      if (day < today && !canTick && state === 'open') facts.push('Not done')
      if (day <= today && targetAmount !== null) {
        facts.push(amountWords(amount ?? 0, targetAmount, habit.unit))
      }
      facts.push(period && `${period.done} of ${period.target} this ${period.unit}`)
      break
    }
    case 'routine':
      facts.push(item.steps.length > 0 && progressWords(item))
      facts.push(
        item.period && `${item.period.done} of ${item.period.target} this ${item.period.unit}`,
      )
      break
    case 'milestone':
      facts.push('Milestone')
      break
    case 'goal':
      facts.push('Goal')
      break
  }
  if (item.kind !== 'goal') facts.push(item.goal?.title ?? null)
  return facts.filter((fact) => typeof fact === 'string')
}

export const timeOf = ({ time }: CalendarItem): string | undefined =>
  time === null ? undefined : timeWords(time)
