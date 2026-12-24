import { createFileRoute } from '@tanstack/react-router'
import { TaskBoard } from '../tasks/board'

export const Route = createFileRoute('/goals/tasks')({
  component: TasksRoute,
  /** `task` opens that one, such as from its notification. */
  validateSearch: ({ task }): { task?: string | undefined } => ({
    task: typeof task === 'string' ? task : undefined,
  }),
})

function TasksRoute() {
  const { task } = Route.useSearch()
  const navigate = Route.useNavigate()
  return <TaskBoard asked={task} onAsked={() => navigate({ search: {}, replace: true })} />
}
