import type { DayPlan, WeekSummary } from '@goalwren/data'
import { checkInCard, type Day, isQuiet, numberWords } from '@goalwren/domain'
import { Glide, IconButton } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { usePartOfDay } from '../check-in/use-part-of-day'
import { usePutAway } from '../check-in/use-put-away'
import { putAway, useIsAway, useReview } from './use-review'
import { WeekMosaic } from './week-mosaic'

function Card({ week, done, onPutAway }: WeekSummary & { onPutAway?: () => void }) {
  const quiet = isQuiet(done.length)
  return (
    <section aria-label="Your week" className="flex max-w-xl items-start rounded-lg bg-surface">
      <Link
        to="/review"
        className="pressable flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 rounded-lg p-pad-md"
      >
        <span className="min-w-0">
          <span className="block font-bold text-title">Your week</span>
          <span className="mt-1 block text-label text-muted">
            {quiet ? 'A short look back' : `${numberWords(done.length)} done. Look back`}
          </span>
        </span>
        {!quiet && <WeekMosaic week={week} done={done} small />}
      </Link>
      {onPutAway && (
        <div className="py-2 pr-2">
          <IconButton icon={X} label="Put your week away" onClick={onPutAway} />
        </div>
      )}
    </section>
  )
}

/**
 * On Today, under the check-in. It waits while that one asks its question, so there is never more than one card to
 * answer.
 */
export function ReviewOnToday({ plan, busy }: { plan: DayPlan; busy: boolean }) {
  const { day, checkIn } = plan
  const asked = checkInCard(usePartOfDay(day), checkIn, usePutAway(day).away)
  const review = useReview(day)
  const away = useIsAway(review?.week)
  const shown = review && !away && !busy && (!asked || asked.done) ? review : null
  return (
    <Glide by={shown ? shown.week.start : ''}>
      {shown && (
        <div data-glide="review" className="pb-6">
          <Card {...shown} onPutAway={() => putAway(shown.week)} />
        </div>
      )}
    </Glide>
  )
}

/** At the top of Progress for as long as the week can be looked back on, also after it was put away on Today. */
export function ReviewOnProgress({ today }: { today: Day }) {
  const review = useReview(today)
  if (!review) return null
  return (
    <div className="animate-rise-in pb-8">
      <Card {...review} />
    </div>
  )
}
