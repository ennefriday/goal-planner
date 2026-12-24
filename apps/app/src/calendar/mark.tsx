import type { CalendarItem } from '@goalwren/data'
import { AreaIcon, cx, TickMark } from '@goalwren/ui/components'
import { ChevronRight, Flag, Plus, Target } from 'lucide-react'
import { areaOf } from '../habits/area'
import { TickBox } from '../tasks/tick-box'
import { isDone, nameOf } from './facts'
import type { DayActions, ItemOf } from './use-day'

const DISC = 'grid size-11 shrink-0 place-items-center'

type MarkProps = DayActions & { item: CalendarItem }

/** What stands before a name: a box to tick, or what became of it. */
export function Mark({ item, onTask, onHabit }: MarkProps) {
  const name = nameOf(item)
  if (item.kind === 'task') {
    return <TickBox label={name} checked={isDone(item)} onChange={(done) => onTask(item, done)} />
  }
  if (item.kind === 'habit' && item.canTick) {
    return item.targetAmount === null ? (
      <TickBox label={name} checked={isDone(item)} onChange={() => onHabit(item)} />
    ) : (
      <AddBox item={item} onAdd={() => onHabit(item)} />
    )
  }
  return (
    <span className={cx(DISC, 'relative [--tick-fill:var(--area)] [--tick-on:var(--on-area)]')}>
      {isDone(item) ? (
        <>
          <TickMark done filled />
          <span className="sr-only">Done</span>
        </>
      ) : (
        <Kind item={item} />
      )}
    </span>
  )
}

/** Each tap adds one, as on Today. It turns into a check at the target. */
function AddBox({ item, onAdd }: { item: ItemOf<'habit'>; onAdd: () => void }) {
  const done = isDone(item)
  return (
    <button
      type="button"
      aria-label={`Add to ${item.habit.name}`}
      onClick={onAdd}
      className={cx(
        DISC,
        'pressable rounded-full [--tick-fill:var(--area)] [--tick-on:var(--on-area)]',
      )}
    >
      <span aria-hidden className="absolute size-6 rounded-full bg-area-tint" />
      <TickMark done={done} filled />
      <Plus
        aria-hidden
        className={cx(
          'absolute size-4 transition-opacity duration-(--time-tick) ease-out',
          done && 'opacity-0',
        )}
        strokeWidth={3}
      />
    </button>
  )
}

/** What it is, or for a habit that wasn't done, an empty disc. */
function Kind({ item }: { item: CalendarItem }) {
  const look = { 'aria-hidden': true, className: 'size-4.5', strokeWidth: 2.2 } as const
  if (item.kind === 'milestone' || item.kind === 'goal') {
    return (
      <span className="grid size-7 place-items-center rounded-full bg-area-tint">
        {item.kind === 'goal' ? <Target {...look} /> : <Flag {...look} />}
      </span>
    )
  }
  if (item.kind === 'routine') {
    return (
      <span className="grid size-7 place-items-center rounded-full bg-area-tint">
        <ChevronRight {...look} />
      </span>
    )
  }
  const { area, areaName, areaIcon } = areaOf(item.area)
  return <AreaIcon area={area} icon={areaIcon} label={areaName} size="sm" />
}
