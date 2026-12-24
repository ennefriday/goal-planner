import type { DayPlan, HabitOnDay } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { addAmount } from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import { useCallback, useEffect, useState } from 'react'
import { showProblem } from '../problem'

/** What a tap asked for. It is shown at once, and until the storage layer says the same. */
interface Wish {
  done: boolean
  amount: number | null
  saved: boolean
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
export function useTicks({ day, habits }: DayPlan) {
  const data = useData()
  const [wishes, setWishes] = useState<Record<string, Wish>>({})

  // Storage has caught up, so it speaks for itself again.
  useEffect(() => {
    setWishes((now) => {
      const open = Object.entries(now).filter(([id, wish]) => {
        const item = habits.find(({ habit }) => habit.id === id)
        return item && !wish.saved && (isDone(item) !== wish.done || item.amount !== wish.amount)
      })
      return open.length === Object.keys(now).length ? now : Object.fromEntries(open)
    })
  }, [habits])

  // Kept the same between taps, so only the tapped tile is drawn again.
  const tap = useCallback(
    async (item: HabitOnDay) => {
      const { id, kind } = item.habit
      const counts = kind === 'amount'
      const amount = counts ? addAmount(item.amount ?? 0, item.habit.step ?? 1) : null
      const done = counts ? (amount ?? 0) >= (item.targetAmount ?? 0) : !isDone(item)
      const wish: Wish = { done, amount, saved: false }
      const settle = (next: Wish | undefined) =>
        setWishes(({ [id]: latest, ...others }) => {
          // A later tap has its own wish by now.
          if (latest !== wish) return latest ? { ...others, [id]: latest } : others
          return next ? { ...others, [id]: next } : others
        })
      setWishes((now) => ({ ...now, [id]: wish }))
      if (counts || done) tapFeedback()
      try {
        if (amount !== null) await data.habits.setAmount(id, amount, day)
        else if (done) await data.habits.tick(id, day)
        else await data.habits.untick(id, day)
        settle({ ...wish, saved: true })
      } catch (error) {
        settle(undefined)
        showProblem(error)
      }
    },
    [data, day],
  )

  return { items: habits.map((item) => withWish(item, wishes[item.habit.id])), tap }
}
