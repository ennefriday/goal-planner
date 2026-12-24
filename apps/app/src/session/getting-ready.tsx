import { useData, useSyncStatus } from '@goalwren/data/react'
import { Button, ProgressBar } from '@goalwren/ui/components'
import { showProblem } from '../problem'
import { useSession } from './context'
import { SessionNotice } from './notice'

/**
 * Shown once on a new device, until Today can be shown. An account that was made just now has nothing to wait for,
 * so it can start without a connection.
 */
export function GettingReady() {
  const { account, sync, ended, signOut } = useSession()
  const { welcome } = useData()
  const { phase, failing, download } = useSyncStatus(sync)
  const offline = phase === 'offline'
  const stuck = offline || failing || ended
  const percent = download ? (download.done / download.total) * 100 : 0
  return (
    <main className="screen mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <title>Getting your things · Goalwren</title>
      <h1 className="font-extrabold text-display leading-[1.1]">Getting your things</h1>
      <ProgressBar label="Getting your things" value={percent} />
      {phase === 'account_gone' || ended ? (
        <SessionNotice />
      ) : (
        <p role="status" className="min-h-12 text-muted">
          {offline
            ? account.isNew
              ? 'No connection. You can start without one. Goalwren syncs when you’re back online.'
              : 'No connection. This goes on by itself when you’re back online.'
            : failing
              ? 'This is taking a while. It goes on by itself.'
              : 'This happens once on each device.'}
        </p>
      )}
      <div className={stuck ? 'flex flex-col gap-3' : 'invisible flex flex-col gap-3'}>
        {!ended && (
          <Button wide loading={phase === 'syncing'} onClick={() => sync.now()}>
            Try again
          </Button>
        )}
        {account.isNew && !ended ? (
          <Button wide variant="quiet" onClick={() => welcome.startAnyway().catch(showProblem)}>
            Start anyway
          </Button>
        ) : (
          <Button wide variant="quiet" onClick={() => signOut({ discard: true })}>
            Sign out
          </Button>
        )}
      </div>
    </main>
  )
}
