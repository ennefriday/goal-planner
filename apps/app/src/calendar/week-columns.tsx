import type { CalendarDay, CalendarItem, DayOverview } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import { addDays, type Day, dayWords, glanceWords, longDate, type Span } from '@goalwren/domain'
import { cx, ErrorState, Glide, Loading, Roll, Skeleton } from '@goalwren/ui/components'
import { Plus } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { areaOf } from '../habits/area'
import { useKept } from '../kept'
import { Ahead } from './ahead'
import { DayMarks, shadeFor } from './days'
import { factsOf, isDone, isLate, nameOf, timeOf } from './facts'
import { Feeling } from './felt'
import { Mark } from './mark'
import { MoveButton, useDayTarget, useTaskGrip } from './move-tasks'
import { Opens } from './opens'
import { type DayActions, type ItemOf, useDay } from './use-day'
import { onDay } from './words'

type WeekColumnsProps = {
  span: Span
  today: Day
  glances: DayOverview[] | undefined
  onOpen: (task: ItemOf<'task'>['task']) => void
  onAdd: (day: Day) => void
}

/** The week as seven columns. Each fills with colour as things get done. */
export function WeekColumns({ span, today, glances, onOpen, onAdd }: WeekColumnsProps) {
  const { start, end } = span
  const [tries, setTries] = useState(0)
  const { value, error } = useLive(
    (data) => data.calendar.days({ start, end }),
    [start, end, tries],
  )
  const kept = useKept(value)
  if (error) {
    return (
      <ErrorState title="This week couldn’t open" onRetry={() => setTries(tries + 1)}>
        Nothing is lost. Everything is still on this device.
      </ErrorState>
    )
  }
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index))
  return (
    <div className="-mx-1 grid grid-cols-7 items-stretch">
      {days.map((day) => {
        const content = kept?.find((each) => each.day === day)
        return (
          <Column
            key={day}
            day={day}
            today={today}
            glance={glances?.find((each) => each.day === day)}
            onAdd={onAdd}
          >
            {content ? (
              <Content content={content} today={today} onOpen={onOpen} />
            ) : (
              !kept && (
                <Loading>
                  <Skeleton shape="row" />
                </Loading>
              )
            )}
          </Column>
        )
      })}
    </div>
  )
}

type ColumnProps = {
  day: Day
  today: Day
  glance: DayOverview | undefined
  onAdd: (day: Day) => void
  children: ReactNode
}

/** A day of the week under its tile. All of it takes a task that is dragged here. */
function Column({ day, today, glance, onAdd, children }: ColumnProps) {
  const { setNodeRef, look } = useDayTarget(day)
  const heading = useId()
  const isToday = day === today
  return (
    <section
      ref={setNodeRef}
      data-day={day}
      aria-labelledby={heading}
      className={cx(
        'flex min-h-72 min-w-0 flex-col gap-1.5 rounded-lg p-1 transition-opacity duration-(--time-tick)',
        look === 'target' && 'bg-surface',
        look === 'closed' && 'opacity-35',
      )}
    >
      <h2
        id={heading}
        aria-current={isToday ? 'date' : undefined}
        data-shade={shadeFor(day, today, glance)}
        data-look={look === 'target' ? 'target' : undefined}
        className={cx(
          'calendar-day relative flex flex-col items-center rounded-md pt-2 pb-1.5 text-label',
          isToday && 'inset-ring-2 inset-ring-ink',
        )}
      >
        <span className="sr-only">
          {glance ? glanceWords(glance, today) : longDate(day, today)}
        </span>
        <span aria-hidden className="font-semibold">
          {dayWords(day, { weekday: 'short' })}
        </span>
        <span aria-hidden className={cx('text-title', isToday ? 'font-extrabold' : 'font-bold')}>
          {Number(day.slice(8))}
        </span>
        <DayMarks day={day} today={today} glance={glance} />
      </h2>
      {children}
      <button
        type="button"
        aria-label={`Add a task ${onDay(day, today)}`}
        title="Add a task"
        onClick={() => onAdd(day)}
        className="pressable grid min-h-11 w-full place-items-center rounded-md text-muted"
      >
        <Plus aria-hidden className="size-5" strokeWidth={2.2} />
      </button>
    </section>
  )
}

type ContentProps = Pick<WeekColumnsProps, 'today' | 'onOpen'> & { content: CalendarDay }

function Content({ content, today, onOpen }: ContentProps) {
  const { day, checkIn, ahead } = content
  const { items, onTask, onHabit, said } = useDay(content, today)
  return (
    <>
      <Glide by={items.map(({ id }) => id).join()}>
        {items.length > 0 && (
          <ul aria-label={longDate(day, today)} className="flex flex-col gap-1.5">
            {items.map((item) => (
              <Card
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
        )}
      </Glide>
      <div className="px-2 text-label empty:hidden">
        {ahead.length > 0 && <Ahead items={ahead} small />}
        {checkIn?.mood && <Feeling mood={checkIn.mood} />}
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
    </>
  )
}

type CardProps = DayActions & {
  item: CalendarItem
  day: Day
  today: Day
  onOpen: (task: ItemOf<'task'>['task']) => void
}

/** One thing as a small tile: pale, and solid once it is done. */
function Card({ item, day, today, onOpen, ...actions }: CardProps) {
  const done = isDone(item)
  const late = isLate(item, day, today)
  const facts = [late && 'Overdue', ...factsOf(item, day, today)].filter(Boolean).join(' · ')
  const card = (
    <>
      <span
        aria-hidden
        className={cx(
          'fill absolute inset-0 -z-1 rounded-[inherit] bg-area transition-opacity duration-(--time-tick) ease-out',
          !done && 'opacity-0',
        )}
      />
      <div className="flex items-start justify-between">
        <span className="min-w-0 pt-2.5 pl-2.5 font-semibold text-label">{timeOf(item)}</span>
        <Mark item={item} {...actions} />
      </div>
      <Opens
        item={item}
        day={day}
        today={today}
        onOpen={onOpen}
        className="-mt-1 -outline-offset-3 block w-full rounded-md px-2.5 pt-1 pb-2.5"
      >
        <span className="line-clamp-3 break-words font-bold text-label leading-snug">
          {nameOf(item)}
        </span>
        {facts && (
          <span className="mt-0.5 line-clamp-2 break-words text-label">
            <Roll>{facts}</Roll>
          </span>
        )}
      </Opens>
      {item.kind === 'task' && (
        <div className="absolute right-0 bottom-0 rounded-md bg-area-tint opacity-0 focus-within:opacity-100 has-[[aria-pressed=true]]:opacity-100">
          <MoveButton task={item.task} />
        </div>
      )}
    </>
  )
  const { area } = areaOf(item.area)
  const look = cx(
    'relative isolate rounded-md bg-area-tint',
    // On the solid colour, the tick itself is only the check.
    done && 'text-on-area [--tick-fill:transparent]',
  )
  if (item.kind !== 'task') {
    return (
      <li data-area={area} data-glide={item.id} className={look}>
        {card}
      </li>
    )
  }
  return (
    <TaskCard task={item.task} area={area} look={look}>
      {card}
    </TaskCard>
  )
}

type TaskCardProps = {
  task: ItemOf<'task'>['task']
  area: string
  look: string
  children: ReactNode
}

function TaskCard({ task, area, look, children }: TaskCardProps) {
  const { setNodeRef, listeners, isDragging } = useTaskGrip(task)
  return (
    <li
      ref={setNodeRef}
      data-area={area}
      data-glide={task.id}
      {...listeners}
      className={cx(look, 'select-none', isDragging && 'opacity-35')}
    >
      {children}
    </li>
  )
}
