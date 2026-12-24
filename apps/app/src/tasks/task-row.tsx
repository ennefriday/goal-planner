import type { TaskSummary } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { Tick } from '@goalwren/ui/components'
import { areaOf } from '../habits/area'
import { showProblem } from '../problem'

type TaskRowProps = {
  item: Pick<TaskSummary, 'task' | 'goal' | 'area' | 'checklist'>
  /** Opens the task. */
  onOpen: (id: string) => void
  /** Names the goal under the task. Leave it out where the goal is clear already. */
  showGoal?: boolean
}

/** One task in any list. It ticks itself, and a tap beside the tick opens it. */
export function TaskRow({ item }: TaskRowProps) {
  const data = useData()
  const { task } = item
  return (
    <Tick
      label={task.title}
      checked={task.status === 'done'}
      area={areaOf(item.area).area}
      onChange={(done) =>
        void (done ? data.tasks.complete(task.id) : data.tasks.reopen(task.id)).catch(showProblem)
      }
    />
  )
}
