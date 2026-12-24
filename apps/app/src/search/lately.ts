import { remember, remembered } from '../remember'

const KEY = 'goalwren.lately'
const MOST = 4

/** What was opened from the search last, newest first. Only ids and addresses are kept, never words. */
export function lately(): string[] {
  try {
    const kept: unknown = JSON.parse(remembered(KEY) ?? '[]')
    return Array.isArray(kept) ? kept.filter((key) => typeof key === 'string') : []
  } catch {
    return []
  }
}

export const opened = (key: string) =>
  remember(KEY, JSON.stringify([key, ...lately().filter((other) => other !== key)].slice(0, MOST)))
