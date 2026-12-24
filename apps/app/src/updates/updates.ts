/** Looks for a new version of the Windows app when it opens and once a day. It is fetched without a word. */
import { lookForUpdate, updatesItself } from '@goalwren/platform/updates'
import { create } from 'zustand'

/** The app opens first. */
const AFTER_START = 5000
const HOUR = 60 * 60_000
const DAY = 24 * HOUR

const useUpdate = create<{ version?: string }>(() => ({}))

/** The version that is ready. The next start is that one, also if nobody asks for it. */
export const useNewVersion = () => useUpdate((state) => state.version)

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

/** Run once as the app starts. Checks the clock every hour, because a timer stands still while the computer sleeps. */
export function startUpdates() {
  if (!updatesItself()) return
  let lookedAt = 0
  const lookAgain = async () => {
    const now = Date.now()
    if (now - lookedAt < DAY) return
    lookedAt = now
    // Without a connection it tries again in an hour.
    if (!(await look())) lookedAt = 0
  }
  setTimeout(lookAgain, AFTER_START)
  setInterval(lookAgain, HOUR)
}
