import type { DayPlan } from '@goalwren/data'
import { checkInCard } from '@goalwren/domain'
import { Glide } from '@goalwren/ui/components'
import { usePartOfDay } from '../check-in/use-part-of-day'
import { usePutAway } from '../check-in/use-put-away'
import { useQuestion } from './book'
import { CrashCard } from './question'

/** Is there something to ask on Today now? It waits while the check-in asks its question. */
export function useQuestionOnToday({ day, checkIn }: DayPlan): boolean {
  const asked = checkInCard(usePartOfDay(day), checkIn, usePutAway(day).away)
  return useQuestion().length > 0 && (!asked || asked.done)
}

/** The next time the app opens after a crash: above the day, which stays free to use. */
export function CrashQuestionOnToday({ shown }: { shown: boolean }) {
  const crashes = useQuestion()
  return (
    <Glide by={String(shown)}>
      {shown && (
        <div data-glide="crash" className="pb-6">
          <CrashCard crashes={crashes} />
        </div>
      )}
    </Glide>
  )
}
