import {
  type ReminderAccess,
  reminderAccess,
  remindersSupported,
} from '@goalwren/platform/reminders'
import { useCallback, useEffect, useState } from 'react'

export interface PhoneAccess {
  /** What this phone allows. Undefined until it has answered, and always where the app can't remind. */
  access?: ReminderAccess
  failed: boolean
  /** Does something that may change it, and takes over the answer. */
  run: (step: () => Promise<ReminderAccess>) => Promise<void>
  look: () => void
}

/** What this phone allows, looked at again each time the app comes to the front. */
export function usePhoneAccess(): PhoneAccess {
  const [access, setAccess] = useState<ReminderAccess>()
  const [failed, setFailed] = useState(false)

  const run = useCallback(async (step: () => Promise<ReminderAccess>) => {
    try {
      setAccess(await step())
      setFailed(false)
    } catch (error) {
      console.error('Reminders', error)
      setFailed(true)
    }
  }, [])
  const look = useCallback(() => void run(reminderAccess), [run])

  // The user may change permissions in phone settings, then come back.
  useEffect(() => {
    if (!remindersSupported()) return
    const onVisibility = () => document.visibilityState === 'visible' && look()
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [look])

  return { access, failed, run, look }
}
