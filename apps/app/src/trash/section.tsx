import type { TrashItem, TrashTable } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import { Loading, Skeleton, toast } from '@goalwren/ui/components'
import {
  Flag,
  ListChecks,
  type LucideIcon,
  Map as MapIcon,
  Milestone,
  NotebookPen,
  Repeat,
  SquareCheck,
} from 'lucide-react'
import { useRef } from 'react'
import { useJournalLock, useKeepPrivate } from '../lock/use-journal-lock'
import { useFullness } from '../settings/room'
import { SubHeading } from '../settings/sub-heading'
import { EmptyTrash } from './empty'

const KINDS: Record<TrashTable, { name: string; Icon: LucideIcon }> = {
  goals: { name: 'Goal', Icon: Flag },
  plans: { name: 'Plan', Icon: MapIcon },
  milestones: { name: 'Milestone', Icon: Milestone },
  tasks: { name: 'Task', Icon: SquareCheck },
  habits: { name: 'Habit', Icon: Repeat },
  routines: { name: 'Routine', Icon: ListChecks },
  journal_entries: { name: 'Journal entry', Icon: NotebookPen },
}

const timeLeft = (days: number) =>
  days === 0 ? 'Goes today' : `${days} ${days === 1 ? 'day' : 'days'} left`

const detail = (item: TrashItem) =>
  [
    KINDS[item.table].name,
    timeLeft(item.daysLeft),
    item.with > 0 && `with ${item.with} ${item.with === 1 ? 'item' : 'items'}`,
  ]
    .filter(Boolean)
    .join(' · ')

/** Settings: what was deleted in the last 30 days. */
export function TrashSection() {
  const { trash } = useData()
  const { locked } = useJournalLock()
  const heading = useRef<HTMLHeadingElement>(null)
  const isFull = useFullness() !== null
  const { value: items, error } = useLive((data) => data.trash.list(), [])

  const isPrivate = ({ table, name }: TrashItem) =>
    table === 'journal_entries' && !locked && Boolean(name)
  useKeepPrivate(items?.some(isPrivate))
  const nameOf = ({ table, name }: TrashItem) =>
    (table === 'journal_entries' && locked ? '' : name) || KINDS[table].name

  const restore = async (item: TrashItem) => {
    try {
      await trash.restore(item.table, item.id)
      // The button that had the focus is gone.
      heading.current?.focus({ preventScroll: true })
      // Not an entry's title: the message can still be there when the journal locks.
      const name = item.table !== 'journal_entries' && item.name
      toast(`Restored ${name || KINDS[item.table].name.toLowerCase()}`)
    } catch (problem) {
      console.error('Trash', problem)
      toast('Couldn’t restore it. Try again.')
    }
  }
  return (
    <section aria-labelledby="trash-title" className="flex flex-col gap-3 pt-7">
      <SubHeading id="trash-title" ref={heading}>
        Trash
      </SubHeading>
      {error ? (
        <p role="alert" className="text-muted">
          The trash couldn’t open. Reloading usually fixes it.
        </p>
      ) : !items ? (
        <Loading label="Opening the trash">
          <Skeleton shape="row" />
        </Loading>
      ) : items.length === 0 ? (
        <p className="text-muted">Nothing in the trash.</p>
      ) : (
        <>
          <p className="text-muted">Deleted items stay here for 30 days.</p>
          <ul aria-label="Trash" className="rounded-lg bg-surface">
            {items.map((item) => {
              const { Icon } = KINDS[item.table]
              const name = nameOf(item)
              return (
                <li
                  key={item.id}
                  className="flex min-h-14 items-center gap-3 border-line border-b px-pad-md py-2 last:border-b-0"
                >
                  <Icon aria-hidden className="size-5 shrink-0" strokeWidth={2} />
                  <div className="min-w-0 flex-1">
                    <p
                      data-private={isPrivate(item) || undefined}
                      className="break-words font-semibold"
                    >
                      {name}
                    </p>
                    <p className="text-label text-muted">{detail(item)}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Restore ${name}`}
                    onClick={() => restore(item)}
                    className="pressable -mr-2 min-h-11 shrink-0 rounded-sm px-2 font-bold underline decoration-2 underline-offset-4"
                  >
                    Restore
                  </button>
                </li>
              )
            })}
          </ul>
          {isFull && (
            <EmptyTrash
              count={items.reduce((sum, item) => sum + 1 + item.with, 0)}
              onDone={() => heading.current?.focus({ preventScroll: true })}
            />
          )}
        </>
      )}
    </section>
  )
}
