import type { Sync, SyncStatus } from '@goalwren/data'
import { useSyncStatus } from '@goalwren/data/react'
import { useEffect, useState } from 'react'

export type Mark = 'offline' | 'syncing' | 'failing' | null

/** Most syncs are shorter than this, and nobody needs to see those. */
const STEADY_FOR = 1000

export function markFor({ phase, failing }: Pick<SyncStatus, 'phase' | 'failing'>): Mark {
  if (phase === 'offline') return 'offline'
  // While it keeps failing it also keeps trying. Showing both in turn would flicker.
  if (failing) return 'failing'
  return phase === 'syncing' ? 'syncing' : null
}

/** What to show about syncing, once it has been true for a while. One for all screens, so a new one agrees. */
export function useMark(sync: Sync): Mark {
  const mark = markFor(useSyncStatus(sync))
  const [shown, setShown] = useState<Mark>(null)
  useEffect(() => {
    const timer = setTimeout(() => setShown(mark), STEADY_FOR)
    return () => clearTimeout(timer)
  }, [mark])
  return shown
}
