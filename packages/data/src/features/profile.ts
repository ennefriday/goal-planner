import {
  MAX_FOLLOW_UPS,
  NOTIFY_DEFAULTS,
  NOTIFY_TYPES,
  type NotifySettings,
  type NotifyType,
  type QuietHours,
  type ReminderSettings,
} from '@goalwren/domain'
import { fixedId } from '../ids'
import {
  check,
  type Input,
  InputError,
  notificationInput,
  notificationType,
  profileInput,
} from '../input'
import type { Store } from '../store'
import { blank, type Columns, type Row } from '../tables'
import { restartWeeks } from './habits'

export const profile = (store: Store) => ({
  /** The defaults, until the first sync brings the real profile. */
  get: async (): Promise<Columns<'profiles'>> =>
    (await store.db.profiles.get(store.userId)) ?? blank('profiles'),

  update: (patch: Input<typeof profileInput>): Promise<void> =>
    store.write(async (writer) => {
      const before = await store.db.profiles.get(store.userId)
      const profile = await writer.save('profiles', store.userId, check(profileInput, patch))
      if (profile.weekStart !== (before?.weekStart ?? 'monday')) await restartWeeks(writer)
    }),
})

/**
 * Reminder settings, one per type. The type `all` is the main switch and holds the quiet hours. `habits` has the
 * general habit reminder's time and the usual number of follow-ups.
 */
export const notificationSettings = (store: Store) => ({
  list: (): Promise<Row<'notification_settings'>[]> => store.db.notification_settings.toArray(),

  /** All of them, with the defaults filled in. */
  all: (): Promise<NotifySettings> => settingsOf(store),

  /** What the habit reminders go by. */
  reminders: async (): Promise<ReminderSettings> => {
    const { enabled, habits } = await settingsOf(store)
    return {
      enabled: enabled && habits.enabled,
      generalTime: habits.time,
      followUps: habits.followUps,
    }
  },

  /** Null switches them off. */
  setQuiet: async (quiet: QuietHours | null): Promise<void> => {
    if (quiet && quiet.from === quiet.to) {
      const message = 'Choose two different times'
      throw new InputError(message, { quietTo: message })
    }
    return notificationSettings(store).update('all', {
      quietFrom: quiet?.from ?? null,
      quietTo: quiet?.to ?? null,
    })
  },

  update: (type: string, patch: Input<typeof notificationInput>): Promise<void> =>
    store.write(async (writer) => {
      check(notificationType, type)
      const id = fixedId('notification_settings', store.userId, type)
      await writer.save('notification_settings', id, { type, ...check(notificationInput, patch) })
    }),
})

async function settingsOf({ db, userId }: Store): Promise<NotifySettings> {
  const types = ['all', ...NOTIFY_TYPES] as const
  const ids = types.map((type) => fixedId('notification_settings', userId, type))
  const rows = await db.notification_settings.bulkGet(ids)
  const row = (type: NotifyType | 'all') => rows[types.indexOf(type)]
  const main = row('all')
  const own = <T extends NotifyType>(type: T) => ({
    ...NOTIFY_DEFAULTS[type],
    enabled: row(type)?.enabled ?? NOTIFY_DEFAULTS[type].enabled,
  })
  const timed = <T extends 'habits' | 'morning' | 'evening' | 'review'>(type: T) => ({
    ...own(type),
    time: row(type)?.time ?? NOTIFY_DEFAULTS[type].time,
  })
  const { quietFrom: from, quietTo: to } = main ?? {}
  return {
    enabled: main?.enabled ?? NOTIFY_DEFAULTS.enabled,
    quiet: from && to ? { from, to } : null,
    habits: {
      ...timed('habits'),
      followUps: Math.min(
        row('habits')?.followUps ?? NOTIFY_DEFAULTS.habits.followUps,
        MAX_FOLLOW_UPS,
      ),
    },
    tasks: own('tasks'),
    morning: timed('morning'),
    deadlines: own('deadlines'),
    evening: timed('evening'),
    review: timed('review'),
  }
}
