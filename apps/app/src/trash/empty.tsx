import { Button, ConfirmSheet, toast } from '@goalwren/ui/components'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSession } from '../session/context'

type EmptyTrashProps = { count: number; onDone: () => void }

/** For an account that is getting full. Otherwise the 30 days take care of it. */
export function EmptyTrash({ count, onDone }: EmptyTrashProps) {
  const { sync } = useSession()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  const empty = async () => {
    setBusy(true)
    const isEmpty = await sync.emptyTrash()
    setBusy(false)
    setAsking(false)
    toast(isEmpty ? 'Trash emptied' : 'Couldn’t empty the trash. Check your connection.')
    if (isEmpty) onDone()
  }
  return (
    <>
      <Button variant="quiet" wide icon={Trash2} onClick={() => setAsking(true)}>
        Empty trash
      </Button>
      <ConfirmSheet
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={empty}
        loading={busy}
        title="Empty the trash?"
        confirmLabel="Empty trash"
        danger
      >
        {count === 1 ? '1 item goes' : `${count} items go`} for good, on every device. This can’t be
        undone.
      </ConfirmSheet>
    </>
  )
}
