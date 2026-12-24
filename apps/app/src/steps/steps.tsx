import type { TaskSummary } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import { TaskRow } from '../tasks/task-row'

type StepsProps = {
  of: { type: 'goals' | 'plans' | 'milestones'; id: string }
  /** Opens a task's sheet, which the page around this owns. */
  onOpenTask: (id: string) => void
}

/** What is under a goal, plan or milestone: its plans, milestones and tasks. */
export function Steps({ of, onOpenTask }: StepsProps) {
  const { value: tasks = [] } = useLive((data) => data.tasks.list(of), [of.type, of.id])
  return tasks.map((item: TaskSummary) => (
    <TaskRow key={item.task.id} item={item} onOpen={onOpenTask} />
  ))
}
