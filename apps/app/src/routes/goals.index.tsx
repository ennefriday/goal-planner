import { createFileRoute } from '@tanstack/react-router'
import { GoalList } from '../goals/list'

export const Route = createFileRoute('/goals/')({ component: Goals })

function Goals() {
  return <GoalList beside={false} />
}
