import { createFileRoute } from '@tanstack/react-router'
import { MilestonePage } from '../steps/milestone-page'

export const Route = createFileRoute('/goals/milestones/$id')({ component: Milestone })

function Milestone() {
  const { id } = Route.useParams()
  // Another milestone is another page: its lists and sheets start afresh.
  return <MilestonePage key={id} id={id} />
}
