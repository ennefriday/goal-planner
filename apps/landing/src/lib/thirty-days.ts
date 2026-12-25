import { addDays, streakOf } from '@goalwren/domain'

export const THIRTY = 30
/** The day that is missed when the page opens. */
export const FIRST_MISS = 18

export interface ThirtyDays {
  /** The streak at the end of each day. */
  streaks: number[]
  now: number
  best: number
  done: number
}

// Any date will do. The page counts days, not dates.
const START = '2026-01-01'
const dayAt = (number: number) => addDays(START, number - 1)

/** Thirty days of one daily habit, counted by the app's own rule. A missed day is lost once the next has begun. */
export function thirtyDays(missed: ReadonlySet<number>): ThirtyDays {
  const days = Array.from({ length: THIRTY }, (_, i) => i + 1)
  const logs = days.map((n) => ({ day: dayAt(n), done: !missed.has(n) }))
  const after = (n: number) =>
    streakOf(
      {
        firstDay: START,
        versions: [{ type: 'daily', startsOn: START, weekStart: 'monday' }],
        pauses: [],
        logs: logs.slice(0, n),
      },
      dayAt(n + 1),
    )
  const last = after(THIRTY)
  return {
    streaks: days.map((n) => after(n).current),
    now: last.current,
    best: last.best,
    done: THIRTY - missed.size,
  }
}

/** The numbers under the thirty days. */
export const sums = ({ now, best, done }: ThirtyDays) =>
  [
    [now, 'day streak now'],
    [best, 'best streak'],
    [done, `of ${THIRTY} days done`],
  ] as const

/** How high a day stands, in percent. Even a missed one leaves a mark. */
export const heightOf = (streak: number) => (streak ? Math.max(4, (streak / THIRTY) * 93) : 4)

/** The last day of each streak carries its number. */
export const labelOf = ({ streaks }: ThirtyDays, index: number) =>
  streaks[index] && !streaks[index + 1] ? String(streaks[index]) : ''
