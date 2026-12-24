import { type Day, parseDay } from '@goalwren/domain'
import { createFileRoute } from '@tanstack/react-router'
import { Today } from '../today/today'

export const Route = createFileRoute('/')({
  component: TodayRoute,
  // In the address, so that coming back from a habit shows the same day.
  validateSearch: (search): { day?: Day | undefined } => ({ day: parseDay(search.day) }),
})

function TodayRoute() {
  const { day } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <Today
      asked={day}
      onDay={(next) => navigate({ search: next ? { day: next } : {}, replace: true })}
    />
  )
}
