import type { WeekSummary } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import { type Day, type Span, weekToReview } from '@goalwren/domain'
import { toast } from '@goalwren/ui/components'
import { usePartOfDay } from '../check-in/use-part-of-day'
import { useKept } from '../kept'
import { setLookedAt, useLookedAt } from './looked-at'

/** The card on Today goes once the week was looked at. */
export const seen = (week: Span) => setLookedAt(week.start)

export function putAway(week: Span) {
  const before = useLookedAt.getState().start
  setLookedAt(week.start)
  toast('Put away. You can still open it on Progress.', { onUndo: () => setLookedAt(before) })
}

export const useIsAway = (week: Span | undefined) =>
  useLookedAt(({ start }) => start === week?.start)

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
