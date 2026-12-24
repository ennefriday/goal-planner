import { useLive } from '@goalwren/data/react'
import { inQuietHours, type QuietHours, timeWords } from '@goalwren/domain'

/** What to say about a time that something is meant for, if it is in the quiet hours. */
export const quietWords = (quiet: QuietHours | null, time: string): string | undefined =>
  quiet && time && inQuietHours(quiet, time)
    ? `In your quiet hours. It will come at ${timeWords(quiet.to)}.`
    : undefined

/** The same for the time of a habit or routine, as long as those remind at all. */
export function useQuietWords() {
  const { value } = useLive((data) => data.notificationSettings.all(), [])
  const quiet = value?.enabled && value.habits.enabled ? value.quiet : null
  return (time: string) => quietWords(quiet, time)
}
