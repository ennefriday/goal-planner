import type { WeekSummary } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import { type Day, type Span, weekToReview } from '@goalwren/domain'
import { toast } from '@goalwren/ui/components'
import { create } from 'zustand'
import { usePartOfDay } from '../check-in/use-part-of-day'
import { useKept } from '../kept'
import { remember, remembered } from '../remember'

const KEY = 'goalwren.review.put-away'

/** The first day of the week that was looked at or put away last. */
const useKeptAway = create(() => ({ start: remembered(KEY) ?? '' }))

function setAway(start: string) {
  remember(KEY, start)
  useKeptAway.setState({ start })
}

/** The card on Today goes once the week was looked at. */
export const seen = (week: Span) => setAway(week.start)

export function putAway(week: Span) {
  const before = useKeptAway.getState().start
  setAway(week.start)
  toast('Put away. You can still open it on Progress.', { onUndo: () => setAway(before) })
}

export const useIsAway = (week: Span | undefined) =>
  useKeptAway(({ start }) => start === week?.start)

/** The week that can be looked back on now, with what was done in it. */
export function useReview(today: Day): WeekSummary | null {
  const part = usePartOfDay(today)
  const { value } = useLive(
    async (data) => {
      const week = weekToReview(today, part, (await data.profile.get()).weekStart)
      return week && data.review.summary(week)
    },
    [today, part],
  )
  return useKept(value) ?? null
}
