import { createFileRoute } from '@tanstack/react-router'
import { Empty, Screen } from '../shell/screen'

export const Route = createFileRoute('/habits')({ component: Habits })

function Habits() {
  return (
    <Screen title="Habits">
      <Empty>Your habits and streaks will be here.</Empty>
    </Screen>
  )
}
