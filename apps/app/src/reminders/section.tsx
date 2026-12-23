import {
  type ReminderAccess,
  reminderAccess,
  remindersSupported,
} from '@goalwren/platform/reminders'
import { Button, ErrorState, Loading, Skeleton } from '@goalwren/ui/components'
import { BellOff, BellRing, Clock, type LucideIcon } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { ReminderHelp } from './help'
import { allowExactTime, allowReminders } from './replan'
import { ReminderSettingsForm } from './settings-form'
import { TestReminders } from './test-reminders'

export function RemindersSection() {
  return (
    <section aria-labelledby="reminders-title" className="flex max-w-md flex-col gap-3 pt-10">
      <h2 id="reminders-title" className="font-bold text-title">
        Reminders
      </h2>
      {remindersSupported() ? (
        <OnThisPhone />
      ) : (
        <p className="text-pretty text-muted">For now, reminders come only from the Android app.</p>
      )}
    </section>
  )
}

function OnThisPhone() {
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

  // The user may change permissions in phone settings, then come back.
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === 'visible') run(reminderAccess)
    }
    look()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [run])

  if (failed) {
    return (
      <ErrorState title="Couldn’t check reminders" onRetry={() => run(reminderAccess)}>
        Your settings are safe.
      </ErrorState>
    )
  }
  if (!access) {
    return (
      <Loading label="Checking reminders">
        <Skeleton shape="row" />
      </Loading>
    )
  }
  return (
    <ReminderSettingsForm permission={<Permission access={access} run={run} />}>
      {access.notifications === 'on' && <TestReminders onFailed={() => run(reminderAccess)} />}
      <ReminderHelp />
    </ReminderSettingsForm>
  )
}

type PermissionProps = {
  access: ReminderAccess
  run: (step: () => Promise<ReminderAccess>) => Promise<void>
}

/** What this phone allows, and the one next step when that isn't enough. */
function Permission({ access, run }: PermissionProps) {
  if (access.notifications === 'ask') {
    return (
      <Status
        icon={BellOff}
        text="Notifications aren’t allowed yet."
        action={
          <Button wide onClick={() => run(allowReminders)}>
            Allow notifications
          </Button>
        }
      />
    )
  }
  if (access.notifications === 'off') {
    return (
      <Status icon={BellOff} text="Blocked on this phone.">
        Open the phone’s Settings, then Apps, Goalwren, Notifications. Switch on notifications, and
        “Reminders” in the list below. Then come back here.
      </Status>
    )
  }
  if (access.exact) return <Status icon={BellRing} text="On, at the exact time." />
  return (
    <Status
      icon={Clock}
      text="On, but they can be up to an hour late."
      action={
        <Button wide onClick={() => run(allowExactTime)}>
          Allow exact time
        </Button>
      }
    >
      Android needs your permission to remind you on the minute.
    </Status>
  )
}

type StatusProps = { icon: LucideIcon; text: string; children?: ReactNode; action?: ReactNode }

function Status({ icon: Icon, text, children, action }: StatusProps) {
  return (
    <div className="flex flex-col gap-4 rounded-lg bg-surface p-4">
      <div role="status" className="flex gap-3">
        <Icon aria-hidden className="size-6 shrink-0" />
        <div className="min-w-0">
          <p className="font-semibold">{text}</p>
          {children && <p className="pt-1 text-label text-muted">{children}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}
