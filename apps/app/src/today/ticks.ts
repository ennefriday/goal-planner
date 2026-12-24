import type { DayPlan, HabitOnDay } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { addAmount } from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import { useCallback } from 'react'
import { useWishes } from '../wishes'

interface Wish {
  done: boolean
  amount: number | null
}

const isDone = (item: HabitOnDay) => item.state === 'done'

function withWish(item: HabitOnDay, wish: Wish | undefined): HabitOnDay {
  if (!wish || item.state === 'paused') return item
  const more = Number(wish.done) - Number(isDone(item))
  return {
    ...item,
    state: wish.done ? 'done' : 'open',
    amount: wish.amount,
    period: item.period && { ...item.period, done: item.period.done + more },
  }
}

/** The day's habits with every tap already in them, and what a tap does. */
export function useTicks({ day, habits }: Pick<DayPlan, 'day' | 'habits'>) {
  const data = useData()
  const { wishes, ask } = useWishes<Wish>(habits)

  // Kept the same between taps, so only the tapped tile is drawn again.
  const tap = useCallback(
    (item: HabitOnDay) => {
      const { id, kind } = item.habit
      const counts = kind === 'amount'
      const amount = counts ? addAmount(item.amount ?? 0, item.habit.step ?? 1) : null
      const done = counts ? (amount ?? 0) >= (item.targetAmount ?? 0) : !isDone(item)
      if (counts || done) tapFeedback()
      return ask(id, { done, amount }, () => {
        if (amount !== null) return data.habits.setAmount(id, amount, day)
        return done ? data.habits.tick(id, day) : data.habits.untick(id, day)
      })
    },
    [data, day, ask],
  )

  return { items: habits.map((item) => withWish(item, wishes[item.habit.id]?.value)), tap }
}
