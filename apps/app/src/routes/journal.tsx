import { Loading } from '@goalwren/ui/components'
import { createFileRoute, Outlet } from '@tanstack/react-router'
import { LockScreen } from '../lock/lock-screen'
import { useJournalLock, useKeepPrivate } from '../lock/use-journal-lock'

export const Route = createFileRoute('/journal')({ component: Journal })

/** Every screen of the journal is behind this door. */
function Journal() {
  const { phase } = useJournalLock()
  useKeepPrivate()
  if (phase === 'checking') return <Loading label="Opening your journal">{null}</Loading>
  if (phase === 'locked') return <LockScreen />
  return (
    <div data-private>
      <Outlet />
    </div>
  )
}
