import { createFileRoute } from '@tanstack/react-router'
import { PlanPage } from '../steps/plan-page'

export const Route = createFileRoute('/goals/plans/$id')({ component: Plan })

function Plan() {
  const { id } = Route.useParams()
  // Another plan is another page: its lists and sheets start afresh.
  return <PlanPage key={id} id={id} />
}
