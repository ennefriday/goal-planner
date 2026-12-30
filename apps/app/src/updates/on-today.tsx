import type { DayPlan } from '@goalwren/data'
import { checkInCard } from '@goalwren/domain'
import { DOWNLOAD_PAGE } from '@goalwren/platform/updates'
import { Glide, IconButton } from '@goalwren/ui/components'
import { Download, X } from 'lucide-react'
import { usePartOfDay } from '../check-in/use-part-of-day'
import { usePutAway } from '../check-in/use-put-away'
import { toldOnToday, useNewsForToday } from './updates'

/**
 * Android: one quiet line above the day, once for each version. It goes with the first tap on it, and it waits while the
 * check-in asks its question.
 */
export function NewVersionOnToday({ plan, busy }: { plan: DayPlan; busy: boolean }) {
  const { day, checkIn } = plan
  const asked = checkInCard(usePartOfDay(day), checkIn, usePutAway(day).away)
  const shown = useNewsForToday() && !busy && (!asked || asked.done)
  return (
    <Glide by={String(shown)}>
      {shown && (
        <div data-glide="new-version" className="-mx-2 flex max-w-xl items-center pb-4">
          <a
            href={DOWNLOAD_PAGE}
            onClick={toldOnToday}
            className="pressable flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-2 font-semibold text-muted"
          >
            <Download aria-hidden className="size-5 shrink-0" strokeWidth={2.2} />
            <span className="min-w-0 break-words">A new version is ready</span>
          </a>
          <IconButton icon={X} label="Put this away" onClick={toldOnToday} />
        </div>
      )}
    </Glide>
  )
}
