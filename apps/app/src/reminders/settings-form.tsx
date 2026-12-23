import { InputError } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import {
  ErrorState,
  Loading,
  SegmentedControl,
  Skeleton,
  Switch,
  TextField,
  toast,
} from '@goalwren/ui/components'
import type { ReactNode } from 'react'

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
  const { value: settings, error } = useLive((data) => data.notificationSettings.reminders(), [])

  const save = (...change: Parameters<typeof notificationSettings.update>) =>
    notificationSettings.update(...change).catch((problem) => {
      console.error('Reminders', problem)
      toast(problem instanceof InputError ? problem.message : 'Couldn’t save. Try again.')
    })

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
    <>
      <Switch
        label="Habit reminders"
        checked={settings.enabled}
        onChange={(enabled) => save('all', { enabled })}
      />
      {settings.enabled && (
        <>
          {permission}
          <TextField
            label="Time for habits without their own"
            type="time"
            required
            value={settings.generalTime}
            // Clearing the time gives an empty text. There is always one, so the old one stays.
            onChange={({ target }) => target.value && save('habits', { time: target.value })}
            help="One reminder a day for all of them, if any are still open."
          />
          <div className="flex flex-col gap-2">
            <SegmentedControl
              label="Remind again if not done"
              options={FOLLOW_UPS}
              value={FOLLOW_UPS[settings.followUps]?.value ?? '2'}
              onChange={(value) => save('habits', { followUps: Number(value) })}
            />
            <p aria-live="polite" className="text-label text-muted empty:hidden">
              {WHEN[settings.followUps]}
            </p>
          </div>
          {children}
        </>
      )}
    </>
  )
}
