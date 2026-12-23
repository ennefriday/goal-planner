import { EmptyState, iconButtonClass } from '@goalwren/ui/components'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Settings } from 'lucide-react'
import { Screen } from '../shell/screen'

export const Route = createFileRoute('/')({ component: Today })

function Today() {
  return (
    <Screen
      title="Today"
      action={
        <Link
          to="/settings"
          aria-label="Settings"
          className={`${iconButtonClass} -mr-2.5 desk:hidden`}
        >
          <Settings aria-hidden size={24} strokeWidth={2} />
        </Link>
      }
    >
      <EmptyState>Your habits and tasks for today will be here.</EmptyState>
    </Screen>
  )
}
