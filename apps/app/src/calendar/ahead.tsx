import type { CalendarItem } from '@goalwren/data'
import { countOf } from '@goalwren/domain'
import { AreaIcon, cx } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { ChevronDown, ListChecks } from 'lucide-react'
import { useId, useState } from 'react'
import { areaOf } from '../habits/area'
import { nameOf, timeOf } from './facts'

/** The habits and routines of a day ahead: one quiet line that opens. */
export function Ahead({ items, small }: { items: CalendarItem[]; small?: boolean }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  if (items.length === 0) return null
  const count = (kind: CalendarItem['kind']) => items.filter((item) => item.kind === kind).length
  const [habits, routines] = [count('habit'), count('routine')]
  return (
    <div data-glide="ahead">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={cx(
          'pressable -mx-2 inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-left font-semibold text-muted',
          small && 'text-label',
        )}
      >
        {[habits > 0 && countOf(habits, 'habit'), routines > 0 && countOf(routines, 'routine')]
          .filter(Boolean)
          .join(', ')}
        <ChevronDown
          aria-hidden
          className={cx(
            'size-4 shrink-0 transition-transform duration-(--time-tick) ease-out',
            open && 'rotate-180',
          )}
          strokeWidth={2.4}
        />
      </button>
      <ul id={id} hidden={!open} className="animate-unfold">
        {items.map((item) => (
          <li key={item.id}>
            <Planned item={item} small={small} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function Planned({ item, small }: { item: CalendarItem; small?: boolean }) {
  const { area, areaName, areaIcon } = areaOf(item.area)
  const time = timeOf(item)
  const look = cx('flex min-h-11 items-center gap-2 py-1', small && 'text-label')
  const words = (
    <>
      {item.kind === 'routine' ? (
        <ListChecks aria-label="Routine" role="img" className="size-5 shrink-0" strokeWidth={2} />
      ) : (
        <AreaIcon area={area} icon={areaIcon} label={areaName} size="sm" />
      )}
      <span className="min-w-0 break-words">
        <span className="font-semibold">{nameOf(item)}</span>
        {time && <span className="text-label text-muted"> {time}</span>}
      </span>
    </>
  )
  if (item.kind !== 'habit') return <span className={look}>{words}</span>
  return (
    <Link
      to="/habits/$id"
      params={{ id: item.id }}
      className={cx('pressable -mx-2 rounded-md px-2', look)}
    >
      {words}
    </Link>
  )
}
