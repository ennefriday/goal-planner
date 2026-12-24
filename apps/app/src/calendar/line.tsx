import type { CalendarItem } from '@goalwren/data'
import type { Day } from '@goalwren/domain'
import { cx, Roll } from '@goalwren/ui/components'
import { ClockAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { areaOf } from '../habits/area'
import { factsOf, isDone, isLate, nameOf, timeOf } from './facts'
import { Mark } from './mark'
import { MoveButton, useTaskGrip } from './move-tasks'
import { Opens } from './opens'
import type { DayActions, ItemOf } from './use-day'

type LineProps = DayActions & {
  item: CalendarItem
  day: Day
  today: Day
  onOpen: (task: ItemOf<'task'>['task']) => void
}

/** One thing of the day: tick it on the left, or tap it to open it. */
export function Line({ item, day, today, onOpen, ...actions }: LineProps) {
  const time = timeOf(item)
  const late = isLate(item, day, today)
  const facts = factsOf(item, day, today).join(' · ')
  return (
    <Shell item={item}>
      <div className="-ml-2 pt-1.5">
        <Mark item={item} {...actions} />
      </div>
      <Opens
        item={item}
        day={day}
        today={today}
        onOpen={onOpen}
        className="-outline-offset-3 flex min-h-14 min-w-0 flex-1 flex-col justify-center rounded-md px-2 py-2.5"
      >
        <span
          className={cx(
            'line-clamp-2 break-words font-semibold leading-snug',
            isDone(item) && 'text-muted',
          )}
        >
          {nameOf(item)}
        </span>
        <span className="mt-0.5 line-clamp-2 break-words text-label text-muted empty:hidden">
          {late && (
            <span className="font-semibold text-ink">
              <ClockAlert
                aria-hidden
                className="mr-1 inline size-4 align-[-0.2em]"
                strokeWidth={2.2}
              />
              Overdue
            </span>
          )}
          {late && (time || facts) && ' · '}
          {time && <span className="font-semibold text-ink">{time}</span>}
          {time && facts && ' · '}
          {facts && <Roll>{facts}</Roll>}
        </span>
      </Opens>
      {item.kind === 'task' && (
        <div className="pt-1.5 opacity-0 focus-within:opacity-100 group-hover:opacity-100 has-[[aria-pressed=true]]:opacity-100">
          <MoveButton task={item.task} />
        </div>
      )}
    </Shell>
  )
}

/** Lines out of view cost nothing. They keep room at the sides for what sticks out, such as the focus ring. */
const LINE =
  'group relative -mx-2 flex items-start gap-1 px-2 [contain-intrinsic-size:auto_4rem] [content-visibility:auto] before:absolute before:inset-x-2 before:top-0 before:border-line before:border-t first:before:hidden'

function Shell({ item, children }: { item: CalendarItem; children: ReactNode }) {
  const { area } = areaOf(item.area)
  if (item.kind === 'task') {
    return (
      <TaskShell task={item.task} area={area}>
        {children}
      </TaskShell>
    )
  }
  return (
    <li data-area={area} data-glide={item.id} className={LINE}>
      {children}
    </li>
  )
}

type TaskShellProps = { task: ItemOf<'task'>['task']; area: string; children: ReactNode }

function TaskShell({ task, area, children }: TaskShellProps) {
  const { setNodeRef, listeners, isDragging } = useTaskGrip(task)
  return (
    <li
      ref={setNodeRef}
      data-area={area}
      data-glide={task.id}
      {...listeners}
      className={cx(
        LINE,
        'select-none transition-opacity duration-(--time-tick) [-webkit-touch-callout:none]',
        isDragging && 'opacity-35',
      )}
    >
      {children}
    </li>
  )
}
