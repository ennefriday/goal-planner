/** Which notifications the phone sends, and when. The rules are in docs/NOTIFICATIONS.md. */
export type {
  Deadline,
  PlannedReminder,
  ReminderFacts,
  ReminderHabit,
  ReminderMoment,
  ReminderPart,
  ReminderRoutine,
  ReminderTask,
  Snooze,
} from './reminders/facts'
export { reminderId } from './reminders/ids'
export { firstReminderLog, MAX_FOLLOW_UPS } from './reminders/open'
export {
  firstReminderDay,
  isReminderNeeded,
  lastReminderDay,
  planReminders,
} from './reminders/plan'
export { isSameSlot, notifyTypeOf, type ReminderSlot, readSlots } from './reminders/slots'

/** What the older settings page shows about habits. The planning goes by `NotifySettings`. */
export interface ReminderSettings {
  enabled: boolean
  generalTime: string
  followUps: number
}
