/**
 * Looks for a new version when the app opens and once a day. On Windows it is fetched without a word. On Android nothing
 * is fetched: the app only learns that there is one.
 */
import { isNewer } from '@goalwren/domain'
import {
  askForVersion,
  asksForUpdates,
  lookForUpdate,
  updatesItself,
} from '@goalwren/platform/updates'
import { create } from 'zustand'
import { remember, remembered } from '../remember'

/** The app opens first. */
const AFTER_START = 5000
const HOUR = 60 * 60_000
const DAY = 24 * HOUR

/** On Android these outlive a restart, so that a phone asks once a day however often the app is opened. */
const ASKED_KEY = 'goalwren.update.asked'
const VERSION_KEY = 'goalwren.update.version'
const SEEN_KEY = 'goalwren.update.seen'

const useUpdate = create<{ version?: string; seen: string | null }>(() => ({
  seen: remembered(SEEN_KEY),
}))

/** The version that is ready. On Windows the next start is that one, also if nobody asks for it. */
export const useNewVersion = () => useUpdate((state) => state.version)

/** Is there one that Today hasn't told of yet? Only on Android. Afterwards it is in News and in About. */
export const useNewsForToday = () =>
  useUpdate(({ version, seen }) => !updatesItself() && !!version && version !== seen)

export function toldOnToday() {
  const { version } = useUpdate.getState()
  if (!version) return
  remember(SEEN_KEY, version)
  useUpdate.setState({ seen: version })
}

async function look(): Promise<boolean> {
  try {
    useUpdate.setState({ version: await lookForUpdate() })
    return true
  } catch (error) {
    // Mostly no connection.
    console.warn('Updates', error)
    return false
  }
}

/** Checks the clock every hour, because a timer stands still while the device sleeps. */
function everyHour(work: () => void) {
  setTimeout(work, AFTER_START)
  setInterval(work, HOUR)
}

function startOnWindows() {
  let lookedAt = 0
  everyHour(async () => {
    const now = Date.now()
    if (now - lookedAt < DAY) return
    lookedAt = now
    // Without a connection it tries again in an hour.
    if (!(await look())) lookedAt = 0
  })
}

async function startOnAndroid() {
  if (!(await asksForUpdates())) return
  const know = (version: string | null) => {
    if (version)
      useUpdate.setState({ version: isNewer(version, __APP_VERSION__) ? version : undefined })
  }
  know(remembered(VERSION_KEY))
  everyHour(async () => {
    const now = Date.now()
    const since = now - Number(remembered(ASKED_KEY) ?? 0)
    // Less than nothing means that the clock was set back.
    if ((since >= 0 && since < DAY) || !navigator.onLine) return
    // Also when it fails: once a day is once a day.
    remember(ASKED_KEY, String(now))
    try {
      const version = await askForVersion()
      if (version) remember(VERSION_KEY, version)
      know(version)
    } catch (error) {
      console.warn('Updates', error)
    }
  })
}

/** Run once as the app starts. */
export function startUpdates() {
  if (updatesItself()) startOnWindows()
  else startOnAndroid().catch((error) => console.warn('Updates', error))
}
