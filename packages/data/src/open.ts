import type { Day } from '@goalwren/domain'
import { liveQuery } from 'dexie'
import { createDatabase, NEW_STATE } from './db'
import { activity } from './features/activity'
import { badges } from './features/badges'
import { categories } from './features/categories'
import { checkIns } from './features/check-ins'
import { goals } from './features/goals'
import { habits } from './features/habits'
import { journal } from './features/journal'
import { milestones } from './features/milestones'
import { plans } from './features/plans'
import { notificationSettings, profile } from './features/profile'
import { reminderFacts } from './features/reminders'
import { routines } from './features/routines'
import { tasks } from './features/tasks'
import { dayPlan } from './features/today'
import { trash } from './features/trash'
import { type Device, Store } from './store'
import { type Sync, type SyncOptions, startSync } from './sync/engine'
import type { Transport } from './sync/transport'

export interface Watched<T> {
  subscribe(observer: { next: (value: T) => void; error?: (error: unknown) => void }): {
    unsubscribe(): void
  }
}

const thisDevice: Device = {
  now: () => Date.now(),
  timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
}

/**
 * Opens a signed-in user's data on this device. Everything works offline. Changes that break a rule throw an
 * `InputError` with a message for the user, and save nothing.
 */
export async function openData(userId: string, device: Device = thisDevice): Promise<Data> {
  return dataOf(await openStore(userId, device))
}

export async function openStore(userId: string, device: Device): Promise<Store> {
  const db = createDatabase(userId)
  await db.open()
  await db.transaction('rw', db.state, async () => {
    if (!(await db.state.get('sync'))) await db.state.add(NEW_STATE)
  })
  return new Store(db, userId, device)
}

export type Data = ReturnType<typeof dataOf>

/** Everything the app can do with a store. */
export function dataOf(store: Store) {
  return {
    userId: store.userId,
    /** The user's own "today". It changes at the time set in "My day ends at". */
    today: (): Promise<Day> => store.today(),
    /** Everything that is planned for a day. */
    day: (day: Day) => dayPlan(store, day),
    /** Everything `planReminders` needs. */
    reminders: () => reminderFacts(store),
    goals: goals(store),
    plans: plans(store),
    milestones: milestones(store),
    tasks: tasks(store),
    categories: categories(store),
    habits: habits(store),
    routines: routines(store),
    checkIns: checkIns(store),
    journal: journal(store),
    profile: profile(store),
    notificationSettings: notificationSettings(store),
    trash: trash(store),
    activity: activity(store),
    badges: badges(store),
    /** Runs a read now, and again whenever something it read has changed, in any tab. */
    watch: <T>(read: () => Promise<T>): Watched<T> => liveQuery(read),
    /** Starts syncing. Call it once per app start, after signing in. */
    startSync: (transport: Transport, options?: SyncOptions): Sync =>
      startSync(store, transport, options),
    close: () => store.db.close(),
  }
}
