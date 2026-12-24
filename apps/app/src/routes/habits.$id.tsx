import { createFileRoute } from '@tanstack/react-router'
import { HabitPage } from '../habits/page'

export const Route = createFileRoute('/habits/$id')({ component: Habit })

function Habit() {
  const { id } = Route.useParams()
  // Another habit is another page: its month and open sheets start afresh.
  return <HabitPage key={id} id={id} />
}
