import { fixedId } from '../ids'
import { check, type Input, notificationInput, notificationType, profileInput } from '../input'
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

/** Reminder settings, one per type. The type `all` is the main switch and holds the quiet hours. */
export const notificationSettings = (store: Store) => ({
  list: (): Promise<Row<'notification_settings'>[]> => store.db.notification_settings.toArray(),

  update: (type: string, patch: Input<typeof notificationInput>): Promise<void> =>
    store.write(async (writer) => {
      check(notificationType, type)
      const id = fixedId('notification_settings', store.userId, type)
      await writer.save('notification_settings', id, { type, ...check(notificationInput, patch) })
    }),
})
