import type { Area } from '@goalwren/ui/areas'

interface Moment {
  screen: string
  /** What the clock shows, as four digits. */
  time: string
  area: Area
  /** The place in `SAYS`. */
  says: number
  /** A notification, in the app's own words. */
  ring?: [string, string]
}

export const MOMENTS: Moment[] = [
  { screen: 'p-day-0', time: '0600', area: 'personal', says: 0, ring: ['Wake up', 'It’s time.'] },
  { screen: 'p-day-1', time: '0602', area: 'personal', says: 1 },
  { screen: 'p-day-2', time: '0615', area: 'health', says: 1 },
  { screen: 'p-day-3', time: '0750', area: 'education', says: 2 },
  { screen: 'p-day-4', time: '1206', area: 'spiritual', says: 3 },
  { screen: 'p-day-4', time: '1815', area: 'health', says: 4, ring: ['Run', 'Still open today.'] },
  { screen: 'p-day-5', time: '1840', area: 'health', says: 4 },
  { screen: 'p-day-6', time: '1920', area: 'relationships', says: 5 },
  { screen: 'p-day-7', time: '2034', area: 'financial', says: 5 },
  { screen: 'p-evening', time: '2045', area: 'financial', says: 5 },
]

/** Each picture once, in order. */
export const SCREENS = [...new Set(MOMENTS.map((moment) => moment.screen))]
