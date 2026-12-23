import type { SyncStatus } from '@goalwren/data'
import { useSyncStatus } from '@goalwren/data/react'
import { CloudAlert, CloudOff, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Session } from '../session/context'

const MARKS = {
  offline: { Icon: CloudOff, text: 'Offline' },
  syncing: { Icon: RefreshCw, text: 'Syncing' },
  failing: { Icon: CloudAlert, text: 'Not syncing' },
}
type Mark = keyof typeof MARKS | null

/** Most syncs are shorter, and nobody needs to see those. */
const STEADY_FOR = 1000

export function markFor({ phase, failing }: Pick<SyncStatus, 'phase' | 'failing'>): Mark {
  if (phase === 'offline') return 'offline'
  // While it keeps failing it also keeps trying. Showing both in turn would flicker.
  if (failing) return 'failing'
  return phase === 'syncing' ? 'syncing' : null
}

/** A value once it has stayed the same for a while. */
function useSteady<T>(value: T, start: T, ms: number): T {
  const [steady, setSteady] = useState(start)
  useEffect(() => {
    const timer = setTimeout(() => setSteady(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return steady
}

/** What the user should know about syncing, in the free line under the title. Nothing when all is well. */
export function SyncMark({ sync }: { sync: Session['sync'] }) {
  const mark = useSteady(markFor(useSyncStatus(sync)), null, STEADY_FOR)
  const { Icon, text } = mark ? MARKS[mark] : {}
  return (
    <p
      // Each sync being read aloud would be noise. Being offline is worth saying.
      aria-live={mark === 'syncing' ? 'off' : 'polite'}
      className="absolute bottom-1 left-0 flex h-4 items-center gap-1.5 font-semibold text-label text-muted leading-none"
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
