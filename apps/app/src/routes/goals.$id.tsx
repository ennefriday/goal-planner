import { createFileRoute } from '@tanstack/react-router'
import { GoalList } from '../goals/list'
import { GoalPage } from '../goals/page'

export const Route = createFileRoute('/goals/$id')({ component: Goal })

/** The open goal. Where there is room, the list stays beside it. */
function Goal() {
  const { id } = Route.useParams()
  return (
    <div className="@container">
      <div className="beside:mx-auto beside:grid beside:max-w-[1200px] beside:grid-cols-[26.5rem_1fr]">
        <div className="hidden beside:block">
          <GoalList beside />
        </div>
        {/* Another goal is another page: its open sheets start afresh. */}
        <GoalPage key={id} id={id} />
      </div>
    </div>
  )
}
