import type { TaskDetails } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import type { Day } from '@goalwren/domain'
import { EmptyState, ErrorState, Sheet } from '@goalwren/ui/components'
import { useState } from 'react'
import { NewTask } from './new-task'
import { OpenTask } from './open-task'

type TaskSheetProps = {
  open: boolean
  onClose: () => void
  /** The task to show and change. Without it the sheet adds a new one. */
  id?: string
  /** What a new task belongs to at first. */
  parent?: { type: 'goals' | 'plans' | 'milestones'; id: string } | null
  /** The day a new task is due at first. */
  date?: Day
}

/** Adds a task, or shows one. Give it a new `key` each time it opens. */
export function TaskSheet({ id, parent, date, ...sheet }: TaskSheetProps) {
  return id ? <StoredTask id={id} {...sheet} /> : <NewTask parent={parent} date={date} {...sheet} />
}

type StoredTaskProps = Pick<TaskSheetProps, 'open' | 'onClose'> & { id: string }

function StoredTask({ id, open, onClose }: StoredTaskProps) {
  const [tries, setTries] = useState(0)
  const { value, error } = useLive((data) => data.tasks.get(id), [id, tries])
  // While the sheet slides away after Delete, it still shows the task.
  const [last, setLast] = useState<TaskDetails>()
  if (value && value !== last) setLast(value)

  if (error || (value === null && open)) {
    return (
      <Sheet open={open} onClose={onClose} title="Task">
        {error ? (
          <ErrorState title="This task couldn’t open" onRetry={() => setTries(tries + 1)}>
            Nothing is lost. It is still on this device.
          </ErrorState>
        ) : (
          <EmptyState>This task was deleted. You can bring it back from the trash.</EmptyState>
        )}
      </Sheet>
    )
  }
  // It opens once it has something to show, a few milliseconds later, instead of growing on the way up.
  return last ? <OpenTask open={open} onClose={onClose} details={last} /> : null
}
