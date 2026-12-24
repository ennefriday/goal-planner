import { create } from 'zustand'
import { remember, remembered } from '../remember'

const KEY = 'goalwren.review.put-away'

/** The first day of the week that was looked at or put away last. The card and its notification go by it. */
export const useLookedAt = create(() => ({ start: remembered(KEY) ?? '' }))

export function setLookedAt(start: string) {
  remember(KEY, start)
  useLookedAt.setState({ start })
}
