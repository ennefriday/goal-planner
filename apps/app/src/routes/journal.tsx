import { EmptyState } from '@goalwren/ui/components'
import { createFileRoute } from '@tanstack/react-router'
import { Screen } from '../shell/screen'

export const Route = createFileRoute('/journal')({ component: Journal })

function Journal() {
  return (
    <Screen title="Journal">
      <EmptyState>Your entries will be here.</EmptyState>
    </Screen>
  )
}
