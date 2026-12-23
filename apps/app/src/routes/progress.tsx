import { createFileRoute } from '@tanstack/react-router'
import { Empty, Screen } from '../shell/screen'

export const Route = createFileRoute('/progress')({ component: Progress })

function Progress() {
  return (
    <Screen title="Progress">
      <Empty>Your charts will be here.</Empty>
    </Screen>
  )
}
