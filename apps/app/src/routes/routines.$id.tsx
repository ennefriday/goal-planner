import { type Day, parseDay } from '@goalwren/domain'
import { createFileRoute } from '@tanstack/react-router'
import { RunScreen } from '../routines/run'

export const Route = createFileRoute('/routines/$id')({
  component: RunRoute,
  validateSearch: (search): { day?: Day | undefined } => ({ day: parseDay(search.day) }),
})

function RunRoute() {
  const { id } = Route.useParams()
  const { day } = Route.useSearch()
  // Another routine or day is another run.
  return <RunScreen key={`${id} ${day}`} id={id} asked={day} />
}
