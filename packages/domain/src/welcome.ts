/** The welcome for new users: its steps, what is typed in it, and the one hint that comes after. */
import { addDays, type Day } from './day'

/** The ten life areas, by their colour. */
export type AreaColour =
  | 'health'
  | 'education'
  | 'career'
  | 'business'
  | 'financial'
  | 'relationships'
  | 'spiritual'
  | 'mental'
  | 'personal'
  | 'others'

export const WELCOME_STEPS = ['areas', 'goal', 'habit', 'start', 'end'] as const
export type WelcomeStep = (typeof WELCOME_STEPS)[number]

/** The steps this person goes through. Without a habit there is nothing to start now. */
export const welcomeWay = (hasHabit: boolean): WelcomeStep[] =>
  WELCOME_STEPS.filter((step) => step !== 'start' || hasHabit)

/** The step this many places further on, or back with a number below 0. Stops at both ends. */
export function welcomeStep(from: WelcomeStep, by: number, hasHabit: boolean): WelcomeStep {
  const way = welcomeWay(hasHabit)
  const place = Math.min(Math.max(way.indexOf(from) + by, 0), way.length - 1)
  return way[place] ?? from
}

export const MOST_AREAS = 3

/** The choice after a tap on an area, in the order of tapping, or null when there is no room for another. */
export function toggleArea(chosen: readonly AreaColour[], area: AreaColour): AreaColour[] | null {
  if (chosen.includes(area)) return chosen.filter((other) => other !== area)
  return chosen.length < MOST_AREAS ? [...chosen, area] : null
}

/** The area that something written now belongs to: the one it was given, as long as it is still chosen. */
export const areaFor = (
  given: AreaColour | null,
  chosen: readonly AreaColour[],
): AreaColour | null =>
  given && (chosen.length === 0 || chosen.includes(given)) ? given : (chosen[0] ?? null)

/** When a first habit is done, and the time that stands for it. */
export const TIMES_OF_DAY = {
  morning: '07:00',
  afternoon: '13:00',
  evening: '20:00',
  any: null,
} as const
export type TimeOfDay = keyof typeof TIMES_OF_DAY

const SENTENCE = /^one day,?\s+i(['’]ll|\s+will)(\s+|$)/i

/** The end of "One day I'll…" as the name of a goal. The start may have been typed again. */
export function goalTitle(words: string): string {
  const rest = words.replace(/\s+/g, ' ').trim().replace(SENTENCE, '').replace(/^…\s*/, '')
  const [first = '', ...others] = rest
  return first.toLocaleUpperCase() + others.join('')
}

export type Hint = 'goal' | 'habit' | 'check_in' | 'journal'
const HINT_DAYS = 14

/** The next useful thing that a new user hasn't done yet, for the first two weeks. */
export function nextHint(
  used: Record<Hint, boolean>,
  { welcomed, today }: { welcomed: Day; today: Day },
): Hint | null {
  if (today >= addDays(welcomed, HINT_DAYS)) return null
  return (['goal', 'habit', 'check_in', 'journal'] as const).find((hint) => !used[hint]) ?? null
}
