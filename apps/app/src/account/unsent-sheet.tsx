import { Button, Sheet } from '@goalwren/ui/components'
import { useState } from 'react'
import { useSession } from '../session/context'

type UnsentSheetProps = { open: boolean; onClose: () => void; count: number }

/** Before signing out with changes that only this device has. */
export function UnsentSheet({ open, onClose, count }: UnsentSheetProps) {
  const { sync, ended, signOut } = useSession()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const one = count === 1
  // Without a session, or for refused changes alone, trying to sync can't help.
  const canSync = !ended && sync.status().phase !== 'account_gone' && sync.status().waiting > 0

  const syncFirst = async () => {
    setBusy(true)
    await sync.now()
    setBusy(false)
    const { waiting, problems } = sync.status()
    if (waiting + problems.length === 0) return signOut()
    setFailed(true)
  }
  return (
    <Sheet
      open={open}
      onClose={() => {
        setFailed(false)
        onClose()
      }}
      title={
        one
          ? '1 change isn’t saved to your account'
          : `${count} changes aren’t saved to your account`
      }
      description={`${one ? 'It is' : 'They are'} only on this device. Signing out now deletes ${one ? 'it' : 'them'}.`}
      footer={
        <>
          <Button variant="danger" onClick={() => signOut({ discard: true })}>
            Sign out and delete {one ? 'it' : 'them'}
          </Button>
          {canSync && (
            <Button loading={busy} onClick={syncFirst}>
              Sync, then sign out
            </Button>
          )}
        </>
      }
    >
      <p role="status" className="pb-2 font-semibold empty:hidden">
        {failed &&
          (sync.status().full
            ? 'Your account is full. Make room under Settings, Your data, then try again.'
            : 'Not everything could sync. Check your connection, then try again.')}
      </p>
    </Sheet>
  )
}
