import { EmptyState } from '@goalwren/ui/components'
import { createFileRoute } from '@tanstack/react-router'
import { Screen } from '../shell/screen'

export const Route = createFileRoute('/progress')({ component: Progress })

function Progress() {
  return (
    <Screen title="Progress">
      <EmptyState>Your charts will be here.</EmptyState>
    </Screen>
  )
}
