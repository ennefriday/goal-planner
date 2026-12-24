import type { CalendarItem } from '@goalwren/data'
import type { Day } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { ItemOf } from './use-day'

type OpensProps = {
  item: CalendarItem
  day: Day
  today: Day
  onOpen: (task: ItemOf<'task'>['task']) => void
  className: string
  children: ReactNode
}

/** The words of an item. A tap opens it. A routine only opens on the days it can be run. */
export function Opens({ item, day, today, onOpen, className, children }: OpensProps) {
  const look = cx('pressable text-left', className)
  const { id } = item
  switch (item.kind) {
    case 'task':
      return (
        <button type="button" onClick={() => onOpen(item.task)} className={look}>
          {children}
        </button>
      )
    case 'habit':
      return (
        <Link to="/habits/$id" params={{ id }} className={look}>
          {children}
        </Link>
      )
    case 'milestone':
      return (
        <Link to="/goals/milestones/$id" params={{ id }} className={look}>
          {children}
        </Link>
      )
    case 'goal':
      return (
        <Link to="/goals/$id" params={{ id }} className={look}>
          {children}
        </Link>
      )
    case 'routine':
      if (!item.canRun) return <span className={className}>{children}</span>
      return (
        <Link
          to="/routines/$id"
          params={{ id }}
          search={day === today ? {} : { day }}
          className={look}
        >
          {children}
        </Link>
      )
  }
}
