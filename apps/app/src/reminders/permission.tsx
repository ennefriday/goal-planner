import { isPushOnly } from '@goalwren/platform/push'
import type { ReminderAccess } from '@goalwren/platform/reminders'
import { Button } from '@goalwren/ui/components'
import { BellOff, CircleAlert, Clock, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { allowExactTime, allowReminders } from './replan'
import type { PhoneAccess } from './use-access'

/** The one next step while this phone doesn't allow enough. Nothing once it does. */
export function Permission({ access, failed, run, look }: PhoneAccess) {
  if (failed) {
    return (
      <Status
        icon={CircleAlert}
        text="Couldn’t check this phone."
        action={
          <Button wide onClick={look}>
            Try again
          </Button>
        }
      />
    )
  }
  if (access?.notifications === 'ask') {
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
  if (access?.notifications === 'off') {
    return (
      <Status icon={BellOff} text="Blocked on this phone.">
        {isPushOnly()
          ? 'Open the iPhone’s Settings, then Notifications, Goalwren. Allow notifications. Then come back here.'
          : 'Open the phone’s Settings, then Apps, Goalwren, Notifications. Switch on notifications, and each kind you want in the list below. Then come back here.'}
      </Status>
    )
  }
  if (!access || access.exact) return null
  return (
    <Status
      icon={Clock}
      text="They can be up to an hour late."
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

export const isFine = (access?: ReminderAccess) => access?.notifications === 'on' && access.exact

type StatusProps = { icon: LucideIcon; text: string; children?: ReactNode; action?: ReactNode }

export function Status({ icon: Icon, text, children, action }: StatusProps) {
  return (
    <div className="flex animate-unfold flex-col gap-4 border-line border-t py-4">
      <div role="status" className="flex gap-3">
        <Icon aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={2.2} />
        <div className="min-w-0">
          <p className="font-semibold">{text}</p>
          {children && <p className="pt-1 text-label text-muted">{children}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}
