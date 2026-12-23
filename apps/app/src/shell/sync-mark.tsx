import { CloudAlert, CloudOff, RefreshCw } from 'lucide-react'
import type { Mark } from '../session/sync-mark'

const MARKS = {
  offline: { Icon: CloudOff, text: 'Offline' },
  syncing: { Icon: RefreshCw, text: 'Syncing' },
  failing: { Icon: CloudAlert, text: 'Not syncing' },
}

/** How syncing is going, in the free space under the title, so nothing moves. Nothing when all is well. */
export function SyncMark({ mark }: { mark: Mark }) {
  const { Icon, text } = mark ? MARKS[mark] : {}
  return (
    <p
      // Each sync being read aloud would be noise. Being offline is worth saying. (Not `aria-live`: an open
      // sheet would then leave this screen readable behind it.)
      role={mark === 'syncing' ? undefined : 'status'}
      className="absolute bottom-2.5 left-0 flex h-4 items-center gap-1.5 font-semibold text-label text-muted leading-none"
    >
      {Icon && (
        <>
          <Icon aria-hidden className="size-3.5 animate-fade-in" strokeWidth={2.4} />
          <span className="animate-fade-in">{text}</span>
        </>
      )}
    </p>
  )
}
