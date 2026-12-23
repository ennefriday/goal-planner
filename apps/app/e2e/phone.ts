import type { Page } from '@playwright/test'

export type PhoneOptions = {
  display?: 'granted' | 'prompt' | 'denied'
  exact?: boolean
  /** The tap that opened the app. The phone hands it to the first listener. */
  openedBy?: { actionId: 'done' | 'snooze' | 'tap'; notification: object }
}
export type Sent = {
  id: number
  title: string
  body: string
  extra: { at: string; slot: { habitId: string | null; day: string; time: string } | null }
}
type Phone = {
  records: Record<string, Sent>
  calls: string[]
  tap: (tap: object) => void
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
  await page.addInitScript(({ display = 'granted', exact = true, openedBy }: PhoneOptions) => {
    const load = <T>(key: string, fallback: T): T =>
      JSON.parse(localStorage.getItem(`phone.${key}`) ?? 'null') ?? fallback
    const keep = (key: string, value: unknown) =>
      localStorage.setItem(`phone.${key}`, JSON.stringify(value))
    const allowed = load('allowed', { display, exact })
    const records: Phone['records'] = load('records', {})
    const listeners: ((data: object) => void)[] = []
    let held = openedBy ? [openedBy] : []

    const plugin: Record<string, (options: never) => unknown> = {
      checkPermissions: () => ({ display: allowed.display }),
      requestPermissions: () => {
        allowed.display = 'granted'
        keep('allowed', allowed)
        return { display: allowed.display }
      },
      checkExactNotificationSetting: () => ({ exact_alarm: allowed.exact ? 'granted' : 'denied' }),
      changeExactNotificationSetting: () => {
        allowed.exact = true
        keep('allowed', allowed)
        return { exact_alarm: 'granted' }
      },
      listChannels: () => ({ channels: [] }),
      createChannel: () => ({}),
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
      cancelAll: () => {},
      removeAllDeliveredNotifications: () => {},
      removeListener: () => ({}),
    }
    const calls: string[] = []
    window.phone = {
      records,
      calls,
      tap: (tap) => {
        for (const listener of listeners) listener(tap)
      },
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
          header('SystemBars', ['setStyle']),
        ],
        nativePromise: async (name: string, method: string, given: unknown) => {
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

const LOCAL_DATABASE = 'goalwren-00000000-0000-4000-8000-000000000001'
export const PRAY = '11111111-1111-4111-8111-111111111111'

/**
 * Puts a habit straight into the phone's database, which the app must have opened before. The screens for adding
 * habits have their own tests.
 */
export async function addHabit(page: Page, habit: { id: string; name: string; time?: string }) {
  await page.evaluate(
    async ({ habit, database }) => {
      const db = await new Promise<IDBDatabase>((done, fail) => {
        const request = indexedDB.open(database)
        request.onsuccess = () => done(request.result)
        request.onerror = () => fail(request.error)
      })
      const at = '2026-01-01T00:00:00.000Z'
      const row = { createdAt: at, updatedAt: at, deletedAt: null, rev: 1 }
      const rows = {
        habits: { ...row, id: habit.id, name: habit.name, kind: 'tick', status: 'active' },
        habit_schedules: {
          ...row,
          id: `${habit.id}-schedule`,
          habitId: habit.id,
          startsOn: '2026-01-01',
          type: 'daily',
          weekStart: 'monday',
        },
        ...(habit.time && {
          habit_times: {
            ...row,
            id: `${habit.id}-time`,
            habitId: habit.id,
            time: habit.time,
            followUps: null,
          },
        }),
      }
      const change = db.transaction(Object.keys(rows), 'readwrite')
      for (const [table, value] of Object.entries(rows)) change.objectStore(table).put(value)
      await new Promise((done) => {
        change.oncomplete = done
      })
      db.close()
    },
    { habit, database: LOCAL_DATABASE },
  )
}

/** The habit's logs as they are in the phone's database. */
export const logsOf = (page: Page, habitId: string) =>
  page.evaluate(
    async ({ habitId, database }) => {
      const db = await new Promise<IDBDatabase>((done) => {
        const request = indexedDB.open(database)
        request.onsuccess = () => done(request.result)
      })
      const logs = await new Promise<{ habitId: string; day: string; done: boolean }[]>((done) => {
        const request = db.transaction('habit_logs').objectStore('habit_logs').getAll()
        request.onsuccess = () => done(request.result)
      })
      db.close()
      return logs.filter((log) => log.habitId === habitId).map(({ day, done }) => ({ day, done }))
    },
    { habitId, database: LOCAL_DATABASE },
  )
