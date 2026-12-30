import type { SyncStatus } from '@goalwren/data'
import { useSyncStatus } from '@goalwren/data/react'
import { Button, dismissToast } from '@goalwren/ui/components'
import { type ReactNode, useState } from 'react'
import { useSession } from '../session/context'
import { DeleteAccount } from './delete-account'
import { FullNotice } from './full-notice'
import { NameField } from './name-field'
import { PasswordRow } from './password'
import { Problems } from './problems'
import { UnsentSheet } from './unsent-sheet'

export const changes = (count: number) => `${count} ${count === 1 ? 'change' : 'changes'}`

function lastSync({ lastSyncAt, download }: SyncStatus): string {
  if (download) return `Getting the rest, ${Math.floor((download.done / download.total) * 100)}%`
  if (!lastSyncAt) return 'Not yet'
  const at = new Date(lastSyncAt)
  const time = at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (at.toDateString() === new Date().toDateString()) return `Today, ${time}`
  return `${at.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}, ${time}`
}

/** Settings: who is signed in, how syncing is going, and signing out. */
export function AccountSection() {
  const { account, sync, ended, signOut } = useSession()
  const status = useSyncStatus(sync)
  const { phase, failing, waiting, full, problems } = status
  const [asked, setAsked] = useState(false)
  const [warning, setWarning] = useState(false)
  const unsent = waiting + problems.length
  const blocked = ended || phase === 'account_gone'

  const warn = () => {
    dismissToast() // it would cover the buttons
    setWarning(true)
  }
  return (
    <>
      <NameField />
      <dl className="my-3 rounded-lg bg-surface px-pad-md">
        <Line name="Email">{account.email}</Line>
        <Line name="Last synced">{lastSync(status)}</Line>
        <Line name="Waiting to sync">{waiting === 0 ? 'Nothing' : changes(waiting)}</Line>
      </dl>
      {full && <FullNotice />}
      <Problems problems={problems} sync={sync} busy={phase === 'syncing'} />
      <p role="status" className="text-muted empty:hidden">
        {asked && failing && phase !== 'syncing' && !blocked
          ? navigator.onLine
            ? 'Couldn’t sync. Goalwren keeps trying by itself.'
            : 'No connection. Your changes are safe here and sync later by themselves.'
          : ''}
      </p>
      {!blocked && (
        <Button
          variant="quiet"
          wide
          loading={asked && phase === 'syncing'}
          onClick={async () => {
            setAsked(true)
            await sync.now()
          }}
        >
          Sync now
        </Button>
      )}
      {!blocked && <PasswordRow />}
      <Button variant="quiet" wide onClick={() => (unsent > 0 ? warn() : signOut())}>
        Sign out
      </Button>
      <UnsentSheet open={warning} onClose={() => setWarning(false)} count={unsent} />
      {!blocked && <DeleteAccount />}
    </>
  )
}

const Line = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 border-line border-b py-2 last:border-b-0">
    <dt className="text-muted">{name}</dt>
    <dd className="min-w-0 break-words font-semibold">{children}</dd>
  </div>
)
