import { createFileRoute } from '@tanstack/react-router'
import { TaskBoard } from '../tasks/board'

export const Route = createFileRoute('/goals/tasks')({ component: TaskBoard })
