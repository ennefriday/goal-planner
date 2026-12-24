import type { TaskSummary } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import type { Day } from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import { toast } from '@goalwren/ui/components'
import { useCallback } from 'react'
import { useWishes } from '../wishes'
import { keepInPlace } from './lately'

type Task = TaskSummary['task']

/**
 * Ticks tasks, and shows each tap before it is saved. `stored` is what storage says now. A task stays in its
 * place in every list for a moment. `day` is the day a tick counts for, on the screen of an earlier day.
 */
export function useTaskTicks(stored: unknown, day?: Day) {
  const data = useData()
  const { wishes, ask } = useWishes<boolean>(stored)

  const isDone = (task: Task) => wishes[task.id]?.value ?? task.status === 'done'

  /** With `tell` it says what happened, with a way back. For lists that the task is about to leave. */
  const setDone = useCallback(
    (task: Task, done: boolean, tell = false) => {
      const { id } = task
      keepInPlace(id)
      if (done) tapFeedback()
      void ask(id, done, () => (done ? data.tasks.complete(id, day) : data.tasks.reopen(id)))
      if (!tell) return
      toast(done ? 'Task done' : 'Task reopened', {
        onUndo: () => {
          keepInPlace(id)
          void ask(id, !done, () => putBack(data, task))
        },
      })
    },
    [data, day, ask],
  )

  return { isDone, setDone }
}

/** Gives a task the state it had before. */
function putBack({ tasks }: ReturnType<typeof useData>, before: Task): Promise<void> {
  if (before.status === 'done') return tasks.complete(before.id, before.completedDay ?? undefined)
  return before.status === 'cancelled' ? tasks.cancel(before.id) : tasks.reopen(before.id)
}
