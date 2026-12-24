import { useLive } from '@goalwren/data/react'
import { Button, Disclosure } from '@goalwren/ui/components'
import { useState } from 'react'
import { useKept } from '../kept'
import { lately, useLatelyRound } from './lately'
import { TaskRow } from './task-row'

const PAGE = 30

/** Done and cancelled tasks, behind one line at the end of the list. */
export function Finished({ onOpen }: { onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const [pages, setPages] = useState(1)
  const round = useLatelyRound()
  const { value } = useLive(
    (data) => data.tasks.finished(open ? pages * PAGE : 0, lately),
    [open, pages, round],
  )
  const finished = useKept(value)
  if (!finished?.total) return null
  const { total, items } = finished
  return (
    <div className="border-line border-b">
      <Disclosure label="Done" value={String(total)} open={open} onToggle={() => setOpen(!open)}>
        <ul aria-label="Done">
          {items.map((item) => (
            <li
              key={item.task.id}
              data-glide={item.task.id}
              className="border-line not-first:border-t"
            >
              <TaskRow item={item} onOpen={onOpen} showGoal />
            </li>
          ))}
        </ul>
        {items.length < total && (
          <div className="pt-4">
            <Button variant="quiet" onClick={() => setPages(pages + 1)}>
              Show more
            </Button>
          </div>
        )}
      </Disclosure>
    </div>
  )
}
