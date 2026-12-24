import { useLive } from '@goalwren/data/react'
import { timeWords } from '@goalwren/domain'
import {
  type ReminderAccess,
  reminderAccess,
  remindersSupported,
} from '@goalwren/platform/reminders'
import { Bell, BellOff, BellRing } from 'lucide-react'
import { useEffect, useState } from 'react'
import { onComputer, useRemindsHere } from '../reminders/here'
import { allowReminders } from '../reminders/replan'

const failed = (error: unknown) => console.error('Reminders', error)

/** "Remind me at 7:00". The phone asks for its permission on this tap, and only then. */
export function Remind({ time }: { time: string }) {
  const [access, setAccess] = useState<ReminderAccess>()
  const [asked, setAsked] = useState(false)
  const { isOn, isWaiting } = useRemindsHere()
  const { value: settings } = useLive((data) => data.notificationSettings.all(), [])
  useEffect(() => {
    if (remindersSupported()) reminderAccess().then(setAccess, failed)
  }, [])
  // A computer leaves it to the phone, if there is one.
  if (!(isOn || isWaiting)) return null
  if (!access || !(settings?.enabled && settings.habits.enabled)) return null

  if (access.notifications === 'ask' && !asked) {
    return (
      <button
        type="button"
        onClick={() => {
          setAsked(true)
          allowReminders().then(setAccess, failed)
        }}
        className="pressable flex min-h-13 w-full items-center justify-center gap-2 rounded-md border-2 border-ink px-pad-md py-pad-sm font-bold"
      >
        <Bell aria-hidden className="size-5 shrink-0" strokeWidth={2.4} />
        <span className="min-w-0 break-words">Remind me at {timeWords(time)}</span>
      </button>
    )
  }
  const on = access.notifications === 'on'
  const Icon = on ? BellRing : BellOff
  return (
    <p role="status" className="flex min-h-13 items-center justify-center gap-2 font-bold">
      <Icon
        aria-hidden
        className={on && asked ? 'rings size-5 shrink-0' : 'size-5 shrink-0'}
        strokeWidth={2.4}
      />
      <span className="min-w-0 break-words">
        {on
          ? `Reminder on, ${timeWords(time)}`
          : asked
            ? 'No reminders. You can allow them in Settings.'
            : `Reminders are off on this ${onComputer() ? 'computer' : 'phone'}.`}
      </span>
    </p>
  )
}
