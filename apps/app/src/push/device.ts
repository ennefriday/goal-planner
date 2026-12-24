import { readNote, saveNote } from '../reminders/phone-store'

const KEY = 'goalwren.device'

/** This device's own id. It stays through updates, until someone signs out. */
export function deviceId(): string {
  const known = readNote<string | null>(KEY, null)
  if (known) return known
  const made = crypto.randomUUID()
  saveNote(KEY, made)
  return made
}

/** The next account on this device gets another id, so nobody can see that it was the same one. */
export const forgetDevice = () => saveNote(KEY, null)
