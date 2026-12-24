import { useLive } from '@goalwren/data/react'
import { EmptyState } from '@goalwren/ui/components'
import { createFileRoute } from '@tanstack/react-router'
import { GoalsSwitch } from '../goals/goals-switch'
import { Screen } from '../shell/screen'
import { TaskRow } from '../tasks/task-row'

export const Route = createFileRoute('/goals/tasks')({ component: Tasks })

function Tasks() {
  const { value: tasks } = useLive((data) => data.tasks.list(), [])
  return (
    <Screen title="Tasks">
      <GoalsSwitch at="tasks" />
      {tasks?.length === 0 && <EmptyState>No tasks yet.</EmptyState>}
      {tasks?.map((item) => (
        <TaskRow key={item.task.id} item={item} onOpen={() => {}} />
      ))}
    </Screen>
  )
}
