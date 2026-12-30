import type { Sync, SyncProblem } from '@goalwren/data'
import { Button, ConfirmSheet, dismissToast, toast } from '@goalwren/ui/components'
import { CircleAlert } from 'lucide-react'
import { useState } from 'react'
import { useJournalLock, useKeepPrivate } from '../lock/use-journal-lock'
import { hasPrivateName, withoutPrivateName, wordsOf } from './problem-words'

type ProblemsProps = { problems: SyncProblem[]; sync: Sync; busy: boolean }

/** Changes the server refused. Nothing else waits for them, so this only needs the user when they look. */
export function Problems({ problems: all, sync, busy }: ProblemsProps) {
  const { locked } = useJournalLock()
  const problems = locked ? all.map(withoutPrivateName) : all
  useKeepPrivate(problems.some(hasPrivateName))
  const [asking, setAsking] = useState<SyncProblem>()
  const [open, setOpen] = useState(false)
  const [retrying, setRetrying] = useState(false)
  // Discarding works on an item, so an item with two refused changes is listed once.
  const items = [...new Map(problems.map((p) => [`${p.table}:${p.rowId}`, p])).values()]
  const count = items.length

  const discard = async () => {
    if (!asking) return
    setOpen(false)
    await sync.discard(asking.table, asking.rowId)
    toast(asking.isNew ? 'Removed' : 'Change discarded')
  }
  if (count === 0) return null
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg bg-surface">
        <p role="status" className="flex gap-3 px-pad-md pt-4 pb-2 font-bold">
          <CircleAlert aria-hidden className="size-6 shrink-0" strokeWidth={2.2} />
          {count === 1 ? '1 change couldn’t sync' : `${count} changes couldn’t sync`}
        </p>
        <ul aria-label="Changes that couldn’t sync">
          {items.map((problem) => {
            const { item, reason } = wordsOf(problem)
            return (
              <li
                key={`${problem.table}:${problem.rowId}`}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-line border-b px-pad-md py-3 last:border-b-0"
              >
                <div className="min-w-40 flex-1">
                  <p
                    data-private={hasPrivateName(problem) || undefined}
                    className="break-words font-semibold"
                  >
                    {item}
                  </p>
                  <p className="text-label text-muted">{reason}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Discard the change to ${item}`}
                  onClick={() => {
                    dismissToast() // it would cover the buttons
                    setAsking(problem)
                    setOpen(true)
                  }}
                  className="pressable -mr-2 min-h-11 rounded-sm px-2 font-bold underline decoration-2 underline-offset-4"
                >
                  Discard
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      <Button
        wide
        loading={retrying && busy}
        onClick={async () => {
          setRetrying(true)
          await sync.retry()
          setRetrying(false)
          if (sync.status().problems.length > 0) toast('Still couldn’t sync')
        }}
      >
        {count === 1 ? 'Retry this change' : `Retry ${count} changes`}
      </Button>
      <ConfirmSheet
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={discard}
        title={asking?.isNew ? 'Remove this item?' : 'Discard this change?'}
        confirmLabel={asking?.isNew ? 'Remove item' : 'Discard change'}
        danger
      >
        {asking && wordsOf(asking).discarding}
      </ConfirmSheet>
    </div>
  )
}
