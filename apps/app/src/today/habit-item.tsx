import type { HabitOnDay } from '@goalwren/data'
import { amountWords, timeWords } from '@goalwren/domain'
import { Row, Tile } from '@goalwren/ui/components'
import { ChevronRight, Pencil } from 'lucide-react'
import { memo } from 'react'
import { areaOf } from '../habits/area'
import { streakWords } from '../habits/habit-words'
import type { View } from './view'

/** "3 of 8 glasses" and "1 of 3 this week": whatever the habit has. */
function detailOf({ habit, amount, targetAmount, period }: HabitOnDay): string {
  return [
    targetAmount !== null && amountWords(amount ?? 0, targetAmount, habit.unit),
    period && `${period.done} of ${period.target} this ${period.unit}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

function timeOf(times: HabitOnDay['times'], view: View): string | undefined {
  const [first, ...rest] = times.map(({ time }) => timeWords(time))
  if (!first || rest.length === 0) return first
  return view === 'rows' ? [first, ...rest].join(', ') : `${first} +${rest.length}`
}

type HabitItemProps = {
  item: HabitOnDay
  view: View
  onTap: (item: HabitOnDay) => void
  /** Press and hold. */
  onHold: (item: HabitOnDay) => void
}

export const HabitItem = memo(function HabitItem({ item, view, onTap, onHold }: HabitItemProps) {
  const { habit, state, streak } = item
  const adds = habit.kind === 'amount'
  const Item = view === 'rows' ? Row : Tile
  return (
    <Item
      {...areaOf(item.area)}
      name={habit.name}
      time={timeOf(item.times, view)}
      detail={detailOf(item)}
      // One day is not a streak yet.
      streak={
        streak && streak.current > 1
          ? { count: streak.current, words: streakWords(streak) }
          : undefined
      }
      state={state === 'open' ? 'todo' : state}
      adds={adds}
      onToggle={() => onTap(item)}
      more={{
        label: adds ? `Type an amount: ${habit.name}` : `Open ${habit.name}`,
        icon: adds ? Pencil : ChevronRight,
        onSelect: () => onHold(item),
      }}
    />
  )
})
