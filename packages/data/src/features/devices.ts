import { type Day, dayOf } from '@goalwren/domain'
import type { Store } from '../store'
import { live } from '../tree'

export type DevicePlatform = 'android' | 'windows' | 'web'

/**
 * A phone has reminders for 21 days, its own and the server's. One that was away longer has nothing left to take back.
 */
const SEEN_LATELY = 22 * 24 * 60 * 60_000

/** Which devices this account is used on. The push token is never among it. */
export function devices(store: Store) {
  const { db, device } = store
  const dayAt = (at: string | number, dayEndsAt: number): Day =>
    dayOf(new Date(at), device.timeZone(), dayEndsAt)
  const hasOther = async (id: string, platforms: (string | null)[]): Promise<boolean> => {
    const since = new Date(device.now() - SEEN_LATELY).toISOString()
    return live(await db.devices.toArray()).some(
      (each) =>
        each.id !== id && platforms.includes(each.platform) && (each.lastSeenAt ?? '') > since,
    )
  }
  return {
    /** Tells the others that this one is in use. Writes at most once a day. */
    seen: (id: string, platform: DevicePlatform, appVersion: string): Promise<void> =>
      store.write(async (writer) => {
        const known = await db.devices.get(id)
        const dayEndsAt = (await db.profiles.get(store.userId))?.dayEndsAt ?? 0
        const last = known?.lastSeenAt && dayAt(known.lastSeenAt, dayEndsAt)
        if (last === writer.today && known?.appVersion === appVersion) return
        await writer.save('devices', id, { platform, appVersion, lastSeenAt: writer.at })
      }),

    /** Is there another phone with the Android app that may have reminders of this account? */
    hasOtherPhone: (id: string): Promise<boolean> => hasOther(id, ['android']),

    /** Is there another device that the server may send reminders to? An iPhone uses the web version. */
    hasOtherReached: (id: string): Promise<boolean> => hasOther(id, ['android', 'web']),
  }
}
