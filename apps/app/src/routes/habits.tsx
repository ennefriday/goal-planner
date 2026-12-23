import { EmptyState } from '@goalwren/ui/components'
import { createFileRoute } from '@tanstack/react-router'
import { Screen } from '../shell/screen'

export const Route = createFileRoute('/habits')({ component: Habits })

function Habits() {
  return (
    <Screen title="Habits">
      <EmptyState>Your habits and streaks will be here.</EmptyState>
    </Screen>
  )
}
