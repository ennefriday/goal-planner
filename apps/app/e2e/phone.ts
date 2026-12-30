import type { Page } from '@playwright/test'
import type { FakeSupabase } from './fake-supabase'
import { expect } from './signed-in'

export type PhoneOptions = {
  display?: 'granted' | 'prompt' | 'denied'
  exact?: boolean
  /** Channels that the user switched off in the phone's settings. */
  silenced?: string[]
  /** Google Play services are there, and give the phone this address. */
  pushToken?: string
  /** The app's id, as "app.goalwren.mobile". Without it the phone doesn't say, and the app asks for no new version. */
  appId?: string
  /** How the app ended since it was last open: what our own Android part tells once. */
  crashes?: object[]
  /** The tap that opened the app. The phone hands it to the first listener. */
  openedBy?: { actionId: 'done' | 'snooze' | 'tap'; notification: object }
}
export type Sent = {
  id: number
  title: string
  body: string
  channelId: string
  actionTypeId?: string
  extra: { at: string; slots: { type: string; id?: string; day: string; time: string }[] }
}
type Phone = {
  records: Record<string, Sent>
  calls: string[]
  /** Every vibration, by its strength. */
  felt: string[]
  tap: (tap: object) => void
  /** Whose pushes the native service hears, and from when on it shows what the server planned. */
  hears: () => { user: string; after?: number } | null
}
declare global {
  interface Window {
    phone: Phone
  }
}

/**
 * Stands in for the Android side of the app: the same calls and answers as Capacitor's own bridge, with a phone's
 * memory of what was scheduled. The screens and the whole reminder code above it run for real.
 */
export async function onAndroid(page: Page, options: PhoneOptions = {}) {
  await page.addInitScript((given: PhoneOptions) => {
    const {
      display = 'granted',
      exact = true,
      silenced = [],
      openedBy,
      pushToken,
      appId,
      crashes,
    } = given
    const load = <T>(key: string, fallback: T): T =>
      JSON.parse(localStorage.getItem(`phone.${key}`) ?? 'null') ?? fallback
    const keep = (key: string, value: unknown) =>
      localStorage.setItem(`phone.${key}`, JSON.stringify(value))
    const allowed = load('allowed', { display, exact })
    const records: Phone['records'] = load('records', {})
    const channels: Record<string, object> = load('channels', {})
    const listeners: ((data: object) => void)[] = []
    let held = openedBy ? [openedBy] : []

    const remove = (which: (at: number) => boolean) => {
      for (const { id, extra } of Object.values(records)) {
        if (which(Date.parse(extra.at))) delete records[id]
      }
    }

    const plugin: Record<string, (options: never) => unknown> = {
      checkPermissions: () => ({ display: allowed.display }),
      requestPermissions: () => {
        allowed.display = 'granted'
        keep('allowed', allowed)
        return { display: allowed.display }
      },
      checkExactNotificationSetting: () => ({
        exact_alarm: allowed.exact ? 'granted' : 'denied',
      }),
      changeExactNotificationSetting: () => {
        allowed.exact = true
        keep('allowed', allowed)
        return { exact_alarm: 'granted' }
      },
      listChannels: () => ({ channels: Object.values(channels) }),
      createChannel: (channel: { id: string }) => {
        const importance = silenced.includes(channel.id) ? 0 : 4
        channels[channel.id] = { ...channel, importance }
        keep('channels', channels)
      },
      registerActionTypes: () => ({}),
      getPending: () => ({ notifications: Object.values(records) }),
      schedule: ({ notifications }: { notifications: Sent[] }) => {
        for (const each of notifications) records[each.id] = each
        return { notifications }
      },
      cancel: ({ notifications }: { notifications: Sent[] }) => {
        for (const { id } of notifications) {
          if (Date.parse(records[id]?.extra.at ?? '') > Date.now()) delete records[id]
        }
      },
      removeDeliveredNotificationsById: ({ ids }: { ids: number[] }) => {
        for (const id of ids) delete records[id]
      },
      cancelAll: () => remove((at) => at > Date.now()),
      removeAllDeliveredNotifications: () => remove((at) => at <= Date.now()),
      removeListener: () => ({}),
    }
    /** The phone's Keystore. It uses the place where `signIn` in signed-in.ts leaves the session. */
    const secure: Record<string, (given: { key: string; value: string }) => unknown> = {
      get: ({ key }) => {
        const value = localStorage.getItem(key)
        if (value === null) throw new Error('Item with given key does not exist')
        return { value }
      },
      set: ({ key, value }) => localStorage.setItem(key, value),
      remove: ({ key }) => localStorage.removeItem(key),
    }
    const push: Record<string, (given: object) => unknown> = {
      register: () => {
        if (!pushToken) throw new Error('SERVICE_NOT_AVAILABLE')
        keep('address', pushToken)
        for (const callback of tokenListeners) callback({ token: pushToken })
      },
      unregister: () => keep('address', null),
      follow: (given) => keep('hears', given),
      forget: () => keep('hears', null),
    }
    const tokenListeners: ((data: object) => void)[] = []
    const calls: string[] = []
    const felt: string[] = []
    window.phone = {
      records,
      calls,
      felt,
      tap: (tap) => {
        for (const listener of listeners) listener(tap)
      },
      hears: () => load('hears', null),
    }
    const header = (name: string, methods: string[]) => ({
      name,
      methods: [
        ...methods.map((method) => ({ name: method, rtype: 'promise' })),
        { name: 'addListener', rtype: 'callback' },
      ],
    })
    Object.assign(window, {
      androidBridge: { postMessage() {} },
      Capacitor: {
        PluginHeaders: [
          header('LocalNotifications', Object.keys(plugin)),
          header('SecureStoragePlugin', Object.keys(secure)),
          header('Push', Object.keys(push)),
          header('SystemBars', ['setStyle']),
          header('Haptics', ['impact']),
          ...(crashes ? [header('Crashes', ['phone', 'take', 'forget'])] : []),
          ...(appId ? [header('App', ['getInfo', 'minimizeApp'])] : []),
        ],
        nativePromise: async (name: string, method: string, given: unknown) => {
          if (name === 'SecureStoragePlugin') return secure[method]?.(given as never) ?? {}
          if (name === 'Haptics') felt.push((given as { style: string }).style)
          if (name === 'App' && method === 'getInfo') return { id: appId }
          if (name === 'Crashes') {
            if (method === 'phone') return { maker: 'samsung', model: 'SM-A042F', release: '14' }
            const news = load('crashes', crashes)
            keep('crashes', [])
            return method === 'take' ? { crashes: news } : {}
          }
          if (name === 'Push') return push[method]?.(given as object) ?? {}
          if (name !== 'LocalNotifications') return {}
          calls.push(method)
          // Everything crosses the bridge as text.
          const answer = plugin[method]?.(JSON.parse(JSON.stringify(given ?? {})) as never)
          keep('records', records)
          return answer && JSON.parse(JSON.stringify(answer))
        },
        nativeCallback: (
          name: string,
          _method: string,
          _given: unknown,
          callback: (data: object) => void,
        ) => {
          if (name === 'Push') tokenListeners.push(callback)
          if (name === 'LocalNotifications') {
            listeners.push(callback)
            const waiting = held
            held = []
            setTimeout(() => {
              for (const tap of waiting) callback(tap)
            })
          }
          return '1'
        },
      },
    })
  }, options)
}

export const PRAY = '11111111-1111-4111-8111-111111111111'

/** A habit that this user already has. Opens the app again, and waits until the habit is on this phone. */
export async function addHabit(
  page: Page,
  server: FakeSupabase,
  user: { id: string },
  habit: { id: string; name: string; time?: string },
) {
  server.save(user, 'habits', { name: habit.name }, habit.id)
  server.save(user, 'habit_schedules', {
    habit_id: habit.id,
    starts_on: '2026-01-01',
    type: 'daily',
  })
  if (habit.time) server.save(user, 'habit_times', { habit_id: habit.id, time: habit.time })
  await page.reload()
  await expect.poll(() => rowsOf(page, 'habit_schedules')).toHaveLength(1)
}

/** A table as it is in the phone's database. */
export const rowsOf = (page: Page, table: string) =>
  page.evaluate(async (table) => {
    const { id } = JSON.parse(localStorage.getItem('goalwren.account') ?? '{}')
    const db = await new Promise<IDBDatabase>((done) => {
      const request = indexedDB.open(`goalwren-${id}`)
      request.onsuccess = () => done(request.result)
    })
    const rows = await new Promise<Record<string, unknown>[]>((done) => {
      const request = db.transaction(table).objectStore(table).getAll()
      request.onsuccess = () => done(request.result)
    })
    db.close()
    return rows
  }, table)
