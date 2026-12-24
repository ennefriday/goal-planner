import { InputError } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import type { ReminderSettings } from '@goalwren/domain'
import {
  ErrorState,
  Loading,
  SegmentedControl,
  Skeleton,
  Switch,
  TextField,
  toast,
} from '@goalwren/ui/components'
import { type ReactNode, useState } from 'react'

const FOLLOW_UPS = [
  { value: '0', label: 'No' },
  { value: '1', label: 'Once' },
  { value: '2', label: 'Twice' },
] as const
const WHEN = ['', '15 minutes later.', '15 and 45 minutes later.']

type FormProps = { permission: ReactNode; children: ReactNode }

/** The settings that follow the user to every phone. What is about this phone goes inside, and hides when off. */
export function ReminderSettingsForm({ permission, children }: FormProps) {
  const { notificationSettings } = useData()
  const { value: saved, error } = useLive((data) => data.notificationSettings.reminders(), [])
  // A choice shows at once, and counts until what is saved changes.
  const [choice, setChoice] = useState<{ over?: ReminderSettings } & Partial<ReminderSettings>>({})
  const settings = saved && (choice.over === saved ? { ...saved, ...choice } : saved)

  function save(change: Partial<ReminderSettings>) {
    setChoice((last) => ({ ...(last.over === saved && last), ...change, over: saved }))
    const { enabled, generalTime: time, followUps } = change
    const saving =
      enabled === undefined
        ? notificationSettings.update('habits', { time, followUps })
        : notificationSettings.update('all', { enabled })
    saving.catch((problem) => {
      console.error('Reminders', problem)
      setChoice({})
      toast(problem instanceof InputError ? problem.message : 'Couldn’t save. Try again.')
    })
  }

  if (error) {
    return (
      <ErrorState
        title="Couldn’t open these settings"
        onRetry={() => location.reload()}
        retryLabel="Reload"
      />
    )
  }
  if (!settings) {
    return (
      <Loading label="Opening reminder settings">
        <Skeleton shape="row" />
      </Loading>
    )
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Switch
          label="Habit and routine reminders"
          checked={settings.enabled}
          onChange={(enabled) => save({ enabled })}
        />
        {settings.enabled && permission}
      </div>
      {settings.enabled && (
        <>
          <TextField
            label="Habits without a set time"
            type="time"
            required
            value={settings.generalTime}
            // Clearing the time gives an empty text. There is always one, so the old one stays.
            onChange={({ target }) => target.value && save({ generalTime: target.value })}
            help="One reminder a day, if any are still open."
          />
          <div className="flex flex-col gap-2">
            <SegmentedControl
              label="Remind again if not done"
              options={FOLLOW_UPS}
              value={FOLLOW_UPS[settings.followUps]?.value ?? '2'}
              onChange={(value) => save({ followUps: Number(value) })}
            />
            <p aria-live="polite" className="text-label text-muted empty:hidden">
              {WHEN[settings.followUps]}
            </p>
          </div>
          {children}
        </>
      )}
    </div>
  )
}
