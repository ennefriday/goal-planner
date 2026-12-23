import { createFileRoute, Link } from '@tanstack/react-router'
import { Settings } from 'lucide-react'
import { Empty, Screen } from '../shell/screen'

export const Route = createFileRoute('/')({ component: Today })

function Today() {
  return (
    <Screen
      title="Today"
      action={
        <Link
          to="/settings"
          aria-label="Settings"
          className="-mr-2.5 grid size-11 place-items-center rounded-md desk:hidden"
        >
          <Settings aria-hidden size={24} strokeWidth={2} />
        </Link>
      }
    >
      <Empty>Your habits and tasks for today will be here.</Empty>
    </Screen>
  )
}
