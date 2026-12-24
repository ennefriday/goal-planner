import { useSyncStatus } from '@goalwren/data/react'
import { Button, ConfirmSheet } from '@goalwren/ui/components'
import { UserRoundX } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useSession } from './context'

/** Says that this device can't sync any more and what helps. The app stays usable meanwhile. */
export function SessionNotice() {
  const { account, sync, ended, signInAgain, signOut } = useSession()
  const { phase } = useSyncStatus(sync)
  const [asking, setAsking] = useState(false)

  if (phase === 'account_gone') {
    return (
      <Notice action={<Button onClick={() => setAsking(true)}>Clear this device</Button>}>
        This account was deleted. What you see is only on this device now.
        <ConfirmSheet
          open={asking}
          onClose={() => setAsking(false)}
          onConfirm={() => signOut({ discard: true })}
          title="Clear this device?"
          confirmLabel="Clear this device"
          danger
        >
          Everything Goalwren keeps here is deleted. This can’t be undone.
        </ConfirmSheet>
      </Notice>
    )
  }
  if (!ended) return null
  return (
    <Notice action={<Button onClick={() => signInAgain()}>Sign in</Button>}>
      You were signed out. Sign in as <strong className="break-words">{account.email}</strong> to
      sync again. Everything is still here.
    </Notice>
  )
}

const Notice = ({ action, children }: { action: ReactNode; children: ReactNode }) => (
  <section
    aria-label="Account notice"
    className="mb-5 flex flex-col items-start gap-4 rounded-lg bg-surface p-pad-md desk:flex-row desk:items-center"
  >
    <p role="status" className="flex min-w-0 flex-1 gap-3 font-semibold">
      <UserRoundX aria-hidden className="size-6 shrink-0" strokeWidth={2} />
      <span className="min-w-0">{children}</span>
    </p>
    {action}
  </section>
)
