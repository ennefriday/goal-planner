import type { CalendarDay, CalendarItem } from '@goalwren/data'
import { addAmount, amountWords, type Day, daysBetween, LATE_DAYS } from '@goalwren/domain'
import { useCallback, useMemo, useState } from 'react'
import { useTaskTicks } from '../tasks/ticks'
import { useTicks } from '../today/ticks'

export type ItemOf<K extends CalendarItem['kind']> = Extract<CalendarItem, { kind: K }>
export type DayActions = {
  onTask: (item: ItemOf<'task'>, done: boolean) => void
  /** Ticks a habit, takes the tick back, or adds one to an amount. */
  onHabit: (item: ItemOf<'habit'>) => void
}

/** A day with every tap already in it, and what a tap does. Ticks count as on Today. */
export function useDay({ day, items }: CalendarDay, today: Day) {
  const habits = useMemo(
    () => items.filter((item) => item.kind === 'habit').map((item) => ({ ...item, streak: null })),
    [items],
  )
  const { items: ticked, tap } = useTicks({ day, habits })
  // On yesterday a tick is for yesterday. Longer ago, or ahead, it was done today.
  const ago = daysBetween(day, today)
  const { isDone, setDone } = useTaskTicks(items, ago > 0 && ago <= LATE_DAYS ? day : undefined)
  const [said, setSaid] = useState('')

  const shown = items.map((item): CalendarItem => {
    if (item.kind === 'task') {
      const status = isDone(item.task) ? 'done' : 'todo'
      return status === item.task.status ? item : { ...item, task: { ...item.task, status } }
    }
    const habit = item.kind === 'habit' && ticked.find(({ habit: { id } }) => id === item.id)
    return habit ? { ...item, ...habit } : item
  })

  const onTask: DayActions['onTask'] = useCallback(
    // Without a date it is only on this day because it was done then, so it leaves.
    ({ task }, done) => setDone(task, done, !done && task.dueDate === null),
    [setDone],
  )
  const onHabit: DayActions['onHabit'] = useCallback(
    (item) => {
      void tap({ ...item, streak: null })
      if (item.targetAmount === null) return
      // A counting button doesn't change its state, so a screen reader needs to be told.
      const total = addAmount(item.amount ?? 0, item.habit.step ?? 1)
      setSaid(`${item.habit.name}, ${amountWords(total, item.targetAmount, item.habit.unit)}`)
    },
    [tap],
  )
  return { items: shown, onTask, onHabit, said }
}
