import { EmptyState } from '@goalwren/ui/components'
import { createFileRoute } from '@tanstack/react-router'
import { GoalsSwitch } from '../goals/goals-switch'
import { Screen } from '../shell/screen'

export const Route = createFileRoute('/goals/')({ component: Goals })

function Goals() {
  return (
    <Screen title="Goals">
      <GoalsSwitch at="goals" />
      <EmptyState>Your goals and plans will be here.</EmptyState>
    </Screen>
  )
}
