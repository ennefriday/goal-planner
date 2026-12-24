import type { RoutineOnDay } from '@goalwren/data'
import { timeWords } from '@goalwren/domain'
import { Row, Tile } from '@goalwren/ui/components'
import { areaOf } from '../habits/area'
import { progressWords } from '../routines/words'
import type { View } from './view'

type RoutineItemProps = { item: RoutineOnDay; view: View; onOpen: (id: string) => void }

/** A routine among the day's habits. A tap runs it. */
export function RoutineItem({ item, view, onOpen }: RoutineItemProps) {
  const { routine, period, complete } = item
  const Item = view === 'rows' ? Row : Tile
  return (
    <Item
      {...areaOf(item.area)}
      name={routine.name}
      time={routine.time ? timeWords(routine.time) : undefined}
      detail={[
        progressWords(item),
        period && `${period.done} of ${period.target} this ${period.unit}`,
      ]
        .filter(Boolean)
        .join(' · ')}
      state={complete ? 'done' : 'todo'}
      opens
      onToggle={() => onOpen(routine.id)}
    />
  )
}
