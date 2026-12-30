import type { Day } from '@goalwren/domain'
import { liveQuery } from 'dexie'
import { createDatabase, NEW_STATE } from './db'
import { activity } from './features/activity'
import { badges } from './features/badges'
import { calendar } from './features/calendar'
import { categories } from './features/categories'
import { checkIns } from './features/check-ins'
import { devices } from './features/devices'
import { exporter } from './features/export'
import { goals } from './features/goals'
import { habits } from './features/habits'
import { journal } from './features/journal'
import { journalSearch } from './features/journal-search'
import { links } from './features/links'
import { milestones } from './features/milestones'
import { news } from './features/news'
import { plans } from './features/plans'
import { notificationSettings, profile } from './features/profile'
import { progress } from './features/progress'
import { progressWork } from './features/progress-work'
import { reminderFacts } from './features/reminders'
import { review } from './features/review'
import { routines } from './features/routines'
import { search } from './features/search'
import { steps } from './features/steps'
import { stoppedBy } from './features/stopped'
import { tasks } from './features/tasks'
import { dayPlan } from './features/today'
import { trash } from './features/trash'
import { welcome } from './features/welcome'
import { type Device, Store } from './store'
import { clearUnlessUnsent, type Sync, type SyncOptions, startSync } from './sync/engine'
import type { Transport } from './sync/transport'
import type { Change } from './wire'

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

/**
 * Clears an account from this device without opening it: what is left of a sign-out that was cut short. False when
 * there are changes that only this device has, unless `discard` is set. Then everything is still there.
 */
export async function eraseData(userId: string, { discard = false } = {}): Promise<boolean> {
  const store = await openStore(userId, thisDevice)
  if ((await clearUnlessUnsent(store.db, discard)) > 0 && !discard) {
    store.close()
    return false
  }
  await store.delete()
  return true
}

/**
 * Asks the browser not to clear the data when the device runs low on space. Some browsers ask the user, so
 * call it once there is something worth keeping.
 */
export async function keepOnDevice(): Promise<boolean> {
  const storage = globalThis.navigator?.storage
  if (!storage?.persist) return false
  return (await storage.persisted()) || (await storage.persist())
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
  const entries = journal(store)
  return {
    userId: store.userId,
    /** The user's own "today". It changes at the time set in "My day ends at". */
    today: (): Promise<Day> => store.today(),
    /** Everything that is planned for a day. `keep` names tasks that must stay on screen. */
    day: (day: Day, keep?: Iterable<string>) => dayPlan(store, day, keep),
    /** Everything `planReminders` needs. */
    reminders: () => reminderFacts(store),
    /** Which reminders are over because of what `sync.onSent` handed over. Another device may still have them. */
    stoppedBy: (changes: readonly Change[]) => stoppedBy(store, changes),
    devices: devices(store),
    calendar: calendar(store),
    goals: goals(store),
    plans: plans(store),
    milestones: milestones(store),
    steps: steps(store),
    tasks: tasks(store),
    links: links(store),
    categories: categories(store),
    export: exporter(store),
    habits: habits(store),
    routines: routines(store),
    checkIns: checkIns(store),
    journal: entries,
    journalSearch: journalSearch(store, entries),
    profile: profile(store),
    notificationSettings: notificationSettings(store),
    search: search(store),
    /** Goals, tasks and moods over a week, month or year. */
    progressWork: progressWork(store),
    /** The look back at a week. */
    review: review(store),
    trash: trash(store),
    activity: activity(store),
    badges: badges(store),
    /** What the bell on Today lists. */
    news: news(store),
    progress: progress(store),
    welcome: welcome(store),
    /** Is there enough on this device to show Today? False while a new device downloads for the first time. */
    todayReady: async (): Promise<boolean> =>
      (await store.db.state.get('sync'))?.todayReady ?? false,
    /** Runs a read now, and again whenever something it read has changed, in any tab. */
    watch: <T>(read: () => Promise<T>): Watched<T> =>
      // Dexie only follows every read of an `async` function. Behind a plain one, reads after a few awaits are
      // not noticed, and the screen stops following them.
      liveQuery(async () => read()),
    /** Starts syncing. Call it once per app start, after signing in. */
    startSync: (transport: Transport, options?: SyncOptions): Sync =>
      startSync(store, transport, options),
    /** Calls back when another tab signed out, or something else closed the database. See `Store.onLost`. */
    onLost: (callback: (how: 'deleted' | 'closed') => void): void => store.onLost(callback),
    close: () => store.close(),
  }
}
