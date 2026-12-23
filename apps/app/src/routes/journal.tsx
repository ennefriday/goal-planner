import { createFileRoute } from '@tanstack/react-router'
import { Empty, Screen } from '../shell/screen'

export const Route = createFileRoute('/journal')({ component: Journal })

function Journal() {
  return (
    <Screen title="Journal">
      <Empty>Your entries will be here.</Empty>
    </Screen>
  )
}
