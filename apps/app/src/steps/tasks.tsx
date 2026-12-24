import type { StepTask } from '@goalwren/data'
import { TaskRow } from '../tasks/task-row'
import { useStepList } from './context'

/** The tasks directly under one goal, plan or milestone. */
export function Tasks({ nodes, label }: { nodes: StepTask[]; label: string }) {
  const { isShown, onOpenTask } = useStepList()
  const shown = nodes.filter(({ task }) => isShown(task))
  if (shown.length === 0) return null
  return (
    <ul aria-label={label}>
      {shown.map((item) => (
        <li key={item.task.id} data-glide={item.task.id}>
          <TaskRow item={item} onOpen={onOpenTask} />
        </li>
      ))}
    </ul>
  )
}
