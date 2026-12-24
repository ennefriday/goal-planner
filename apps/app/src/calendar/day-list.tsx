import type { CalendarDay } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import { type Day, longDate, nearWords } from '@goalwren/domain'
import {
  Button,
  EmptyState,
  ErrorState,
  Glide,
  Loading,
  Roll,
  Skeleton,
} from '@goalwren/ui/components'
import { Plus } from 'lucide-react'
import { memo, useDeferredValue, useId, useState } from 'react'
import { useKept } from '../kept'
import { Ahead } from './ahead'
import { isDone } from './facts'
import { Feeling, FeltWords } from './felt'
import { Line } from './line'
import { MoveHint } from './move-tasks'
import { type ItemOf, useDay } from './use-day'

type DayListProps = {
  day: Day
  today: Day
  onOpen: (task: ItemOf<'task'>['task']) => void
  onAdd: (day: Day) => void
}

/** Everything on the chosen day. The last day stays until the next one is read, a few milliseconds later. */
export const DayList = memo(function DayList({ day, today, onOpen, onAdd }: DayListProps) {
  const [tries, setTries] = useState(0)
  const { value, error } = useLive(
    (data) => data.calendar.days({ start: day, end: day }),
    [day, tries],
  )
  // The days themselves come first. Drawing a long list can wait for them.
  const [shown] = useDeferredValue(useKept(value)) ?? []
  if (error) {
    return (
      <ErrorState title="This day couldn’t open" onRetry={() => setTries(tries + 1)}>
        Nothing is lost. Everything is still on this device.
      </ErrorState>
    )
  }
  if (!shown) {
    return (
      <Loading>
        <div className="flex flex-col gap-3">
          <Skeleton shape="title" />
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </div>
      </Loading>
    )
  }
  return <Opened key={shown.day} shown={shown} today={today} onOpen={onOpen} onAdd={onAdd} />
})

type OpenedProps = Omit<DayListProps, 'day'> & { shown: CalendarDay }

function Opened({ shown, today, onOpen, onAdd }: OpenedProps) {
  const { day, done, planned, checkIn, ahead } = shown
  const { items, onTask, onHabit, said } = useDay(shown, today)
  const heading = useId()
  const near = nearWords(day, today)
  const empty = items.length + ahead.length === 0
  return (
    <section aria-labelledby={heading} className="animate-fade-in pb-20 desk:pb-0">
      <div className="flex min-h-13 items-start justify-between gap-4 pb-3">
        <div className="min-w-0">
          <h2 id={heading} className="text-balance font-bold text-title">
            {longDate(day, today)}
          </h2>
          <p className="flex flex-wrap items-center gap-x-1.5 text-muted empty:hidden">
            {near && <span>{near}</span>}
            {near && planned > 0 && <span aria-hidden>·</span>}
            {planned > 0 && (
              <span>
                <Roll>{`${done} of ${planned}`}</Roll> {planned === 1 ? 'habit' : 'habits'} done
              </span>
            )}
            {checkIn?.mood && (
              <>
                {(near || planned > 0) && <span aria-hidden>·</span>}
                <Feeling mood={checkIn.mood} />
              </>
            )}
          </p>
        </div>
        <span className="hidden shrink-0 desk:block">
          <Button variant="quiet" icon={Plus} onClick={() => onAdd(day)}>
            Add
          </Button>
        </span>
      </div>
      <div data-glide-scope className="relative">
        <Glide by={items.map(({ id }) => id).join()}>
          {empty ? (
            <EmptyState>Nothing planned.</EmptyState>
          ) : (
            <>
              <ul aria-label={longDate(day, today)}>
                {items.map((item) => (
                  <Line
                    key={item.id}
                    item={item}
                    day={day}
                    today={today}
                    onOpen={onOpen}
                    onTask={onTask}
                    onHabit={onHabit}
                  />
                ))}
              </ul>
              <Ahead items={ahead} />
              {items.some((item) => item.kind === 'task' && !isDone(item)) && <MoveHint />}
            </>
          )}
          {checkIn && <FeltWords checkIn={checkIn} />}
        </Glide>
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
    </section>
  )
}
