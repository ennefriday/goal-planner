import { LockKeyhole } from 'lucide-react'
import { useEffect, useEffectEvent, useRef } from 'react'
import { Screen } from '../shell/screen'
import { EnterPin } from './enter-pin'
import { useJournalLock } from './use-journal-lock'

/** What the Journal tab shows while it is locked. */
export function LockScreen() {
  const { lock, fingerprint } = useJournalLock()
  const asking = useRef(false)
  const closedAt = useRef(Number.NEGATIVE_INFINITY)

  const ask = async () => {
    if (asking.current) return
    asking.current = true
    try {
      await lock.unlockWithFingerprint()
    } finally {
      asking.current = false
      closedAt.current = performance.now()
    }
  }
  // By itself when the lock comes into view. On some phones the fingerprint window itself hides the app for a
  // moment, and closing it must not open the next one.
  const comesIntoView = useEffectEvent(() => {
    const again = performance.now() - closedAt.current < 1500
    if (fingerprint && document.visibilityState === 'visible' && !again) void ask()
  })
  useEffect(() => {
    const look = () => comesIntoView()
    look()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])

  return (
    <Screen title="Journal">
      <div className="mx-auto flex max-w-sm flex-col items-center gap-5 desk:pt-6">
        <LockKeyhole aria-hidden className="size-8" strokeWidth={2} />
        <h2 className="font-bold text-title">Enter your PIN</h2>
        <EnterPin onTry={lock.unlock} onFingerprint={fingerprint ? ask : undefined} />
      </div>
    </Screen>
  )
}
