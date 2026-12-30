import { type JournalLock, type LockState, openJournalLock } from '@goalwren/platform/journal-lock'
import { keepScreenPrivate } from '@goalwren/platform/private-screen'
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'

/** What someone does who is there. Typing with a phone's keyboard, or speaking, is only an `input`. */
const SIGNS = ['pointerdown', 'pointermove', 'wheel', 'keydown', 'input'] as const

export const LockContext = createContext<JournalLock | null>(null)

/** The lock of this account, watched for as long as the account is open. Only for `SignedIn`. */
export function useOpenLock(accountId: string): JournalLock {
  const [lock] = useState(() => openJournalLock(accountId))
  useEffect(() => {
    lock.load().catch((error) => console.error('Lock', error))
    const root = document.documentElement
    const look = () => {
      const hidden = document.visibilityState === 'hidden'
      // Covered before the phone shows the app again, so nothing flashes by while it finds out how long it was.
      if (hidden && lock.state().phase !== 'off' && document.querySelector('[data-private]')) {
        root.dataset.away = ''
      }
      lock.away(hidden)
      if (!hidden) requestAnimationFrame(() => delete root.dataset.away)
    }
    document.addEventListener('visibilitychange', look)
    const how = { capture: true, passive: true }
    for (const sign of SIGNS) addEventListener(sign, lock.used, how)
    return () => {
      document.removeEventListener('visibilitychange', look)
      for (const sign of SIGNS) removeEventListener(sign, lock.used, how)
      delete root.dataset.away
      lock.stop()
    }
  }, [lock])
  return lock
}

/**
 * Whether what the journal holds must stay hidden now. Everything that shows its text outside the Journal screen
 * asks this first. Also true for the short moment in which nobody knows yet.
 */
export function useJournalLock(): LockState & { locked: boolean; lock: JournalLock } {
  const lock = useContext(LockContext)
  if (!lock) throw new Error('useJournalLock needs SignedIn above it')
  const state = useSyncExternalStore(lock.subscribe, lock.state)
  return { ...state, lock, locked: state.phase === 'checking' || state.phase === 'locked' }
}

/**
 * For whatever shows words that belong to the journal, while there is a lock: the screen stays out of Android's recent
 * apps. Put `data-private` on the words too, which covers the app the moment it goes out of sight. `showing` is false
 * while the words aren't there.
 */
export function useKeepPrivate(showing = true): void {
  const on = useJournalLock().phase !== 'off' && showing
  useEffect(() => (on ? keepScreenPrivate() : undefined), [on])
}
