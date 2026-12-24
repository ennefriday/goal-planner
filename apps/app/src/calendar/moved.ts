import type { TaskSummary } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { type Day, dateWords } from '@goalwren/domain'
import { toast } from '@goalwren/ui/components'
import { useCallback } from 'react'
import { showProblem } from '../problem'
import { inside } from '../tasks/words'

type Task = TaskSummary['task']

/** Says where a task went, with a way back to the day, time, place and reminder it had. */
export function useMoved(today: Day) {
  const { tasks } = useData()
  return useCallback(
    ({ id, dueDate, dueTime, sort, remind, reminderAt }: Task, to: Day | null) =>
      toast(to ? `Moved to ${inside(dateWords(to, today))}` : 'Date removed', {
        onUndo: () =>
          void tasks.update(id, { dueDate, dueTime, sort, remind, reminderAt }).catch(showProblem),
      }),
    [tasks, today],
  )
}
