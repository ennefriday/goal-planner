import { isPushOnly, webPush } from '@goalwren/platform/push'
import { remindersSupported } from '@goalwren/platform/reminders'
import { ErrorState, Loading, Skeleton, Switch } from '@goalwren/ui/components'
import { Bell } from 'lucide-react'
import { ReminderHelp } from './help'
import { onComputer, useRemindsHere } from './here'
import { IPhoneNeeds } from './iphone'
import { OnComputer } from './on-computer'
import { isFine, Permission } from './permission'
import { QuietHoursSetting } from './quiet-hours'
import { TestReminders } from './test-reminders'
import { Types } from './types'
import { usePhoneAccess } from './use-access'
import { useNotifySettings } from './use-notify-settings'

/** What the user hears from Goalwren. The settings follow them to every device, also where nothing can come. */
export function NotificationsPage() {
  const { settings, error, update, setQuiet } = useNotifySettings()
  const phone = usePhoneAccess()
  const here = useRemindsHere()
  const canRemind = remindersSupported()
  const onPhone = canRemind && !onComputer()

  if (error) {
    return (
      <ErrorState
        title="Couldn’t open these settings"
        onRetry={() => location.reload()}
        retryLabel="Reload"
      />
    )
  }
  if (!settings || (canRemind && !phone.access && !phone.failed)) {
    return (
      <Loading label="Opening your notifications">
        <Skeleton shape="row" />
      </Loading>
    )
  }
  const { enabled, quiet } = settings
  const needs = webPush()
  const isFineHere = enabled && isFine(phone.access) && !phone.failed
  const state = isPushOnly()
    ? isFineHere && 'On, with an internet connection'
    : onPhone
      ? isFineHere && 'On, at the exact time'
      : !canRemind && needs === 'none' && 'They come on your Android phone'
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-lg bg-surface px-pad-md py-1.5">
        <Switch
          icon={Bell}
          label="All notifications"
          help={state || undefined}
          checked={enabled}
          onChange={(on) => update('all', { enabled: on })}
        />
        {onPhone && enabled && <Permission {...phone} />}
        {enabled && <IPhoneNeeds what={needs} />}
        {onComputer() && enabled && <OnComputer here={here} phone={phone} />}
      </div>
      {enabled && (
        <div className="flex animate-unfold flex-col gap-8">
          <Types settings={settings} update={update} silenced={phone.access?.silenced ?? []} />
          <QuietHoursSetting quiet={quiet} setQuiet={setQuiet} />
          {canRemind && here.isOn && (
            <div className="border-line border-b">
              {phone.access?.notifications === 'on' && <TestReminders onFailed={phone.look} />}
              {!isPushOnly() && <ReminderHelp />}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
