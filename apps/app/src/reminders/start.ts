import { onReminderAction } from '@goalwren/platform/reminders'
import { recordTap } from './taps'
import { recordAction } from './test-log'

/** Run once as the app starts. The tap that opened the app goes to the first listener, so there is only this one. */
export function startReminders() {
  onReminderAction((tap) => {
    if (tap.slots.length > 0) recordTap(tap)
    else recordAction(tap).catch((error) => console.error('Reminders', error))
  })
}
