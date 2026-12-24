import { timeWords } from '@goalwren/domain'
import type { Theme } from '../theme'

export const THEME_LABELS: Record<Theme, string> = {
  system: 'Same as device',
  light: 'Light',
  dark: 'Dark',
}

/** 150 as "02:30". */
const clock = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, '0')).join(':')

/** "Midnight", or the hour as the device writes it. */
export const endWords = (minutes: number): string =>
  minutes === 0 ? 'Midnight' : timeWords(clock(minutes))

export const dayEndWords = (minutes: number): string =>
  minutes === 0 ? 'Ends at midnight' : `Ends at ${endWords(minutes)}`

/** What the choice does, with a tick half an hour before the day ends, late on a Monday night. */
export const dayEndExample = (minutes: number): string =>
  minutes === 0
    ? `A tick at ${timeWords('00:30')} on Tuesday counts for Tuesday.`
    : `A tick at ${timeWords(clock(minutes - 30))} on Tuesday still counts for Monday.`
