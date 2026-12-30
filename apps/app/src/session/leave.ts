/**
 * Signing out. The phone can end the app after any of these steps, also when someone swipes it away on purpose. So it is
 * noted first, and the next start finishes it before any data opens. The lock on the journal goes after the account:
 * whatever is still here until then stays behind it.
 */
import { eraseData, pushServer } from '@goalwren/data'
import { connect, signOut as forgetAccount } from '@goalwren/platform/auth'
import { forgetJournalLock } from '@goalwren/platform/journal-lock'
import { leavePush, stopHearing } from '../push/saving'
import { readNote, removeNote, saveNote } from '../reminders/phone-store'
import { removeReminders } from '../reminders/replan'

const KEY = 'goalwren.signing-out'

export interface Leaving {
  /** Whose account it is. */
  id: string
  /** Changes that only this device has may go too. */
  discard: boolean
  /** Leaves the address of the screen that was open. */
  goHome: () => Promise<void>
}
type Note = Omit<Leaving, 'goHome'>

/** A sign-out that was begun on this device and not finished. */
export const cutShort = () => readNote<Note | null>(KEY, null)

/** Signs out. `clear` removes the data, unless something in it has to stay. Then this gives false, and nothing changed. */
export async function leave(leaving: Leaving, clear: () => Promise<boolean>): Promise<boolean> {
  saveNote(KEY, { id: leaving.id, discard: leaving.discard } satisfies Note)
  try {
    if (!(await clear())) {
      removeNote(KEY)
      return false
    }
  } catch (error) {
    // The user stays, and what they write from now on must not go at the next start.
    removeNote(KEY)
    throw error
  }
  await theRest(leaving)
  return true
}

/** The same for one that was cut short, before anything of the account is opened or shown. */
export async function finishLeaving(leaving: Leaving): Promise<void> {
  const { id, discard } = leaving
  if (await eraseData(id, { discard })) await theRest(leaving)
  else removeNote(KEY)
}

async function theRest({ id, goHome }: Leaving): Promise<void> {
  const isNoted = cutShort() !== null
  await stopHearing()
  await removeReminders()
  await leavePush(pushServer(connect))
  // Another tab has finished it meanwhile, and someone may have signed in since.
  if (isNoted && !cutShort()) return location.reload()
  await goHome()
  await forgetAccount(async () => {
    await forgetJournalLock(id)
    removeNote(KEY)
  })
}
