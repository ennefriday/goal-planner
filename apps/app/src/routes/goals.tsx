import { createFileRoute } from '@tanstack/react-router'
import { Empty, Screen } from '../shell/screen'

export const Route = createFileRoute('/goals')({ component: Goals })

function Goals() {
  return (
    <Screen title="Goals">
      <Empty>Your goals and plans will be here.</Empty>
    </Screen>
  )
}
