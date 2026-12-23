import { EmptyState } from '@goalwren/ui/components'
import { createFileRoute } from '@tanstack/react-router'
import { Screen } from '../shell/screen'

export const Route = createFileRoute('/goals')({ component: Goals })

function Goals() {
  return (
    <Screen title="Goals">
      <EmptyState>Your goals and plans will be here.</EmptyState>
    </Screen>
  )
}
