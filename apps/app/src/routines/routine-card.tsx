import type { RoutineDetails } from '@goalwren/data'
import type { WeekStart } from '@goalwren/domain'
import { AreaIcon, cx, iconButtonClass, Roll } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { Check, Ellipsis } from 'lucide-react'
import { FillBar } from '../goals/fill-bar'
import { areaOf } from '../habits/area'
import { planWords, progressWords, stepsWords } from './words'

type RoutineCardProps = { item: RoutineDetails; weekStart: WeekStart; onMenu: () => void }

/** A routine in its area's colour: pale until it is complete today, then solid. A tap runs it. */
export function RoutineCard({ item, weekStart, onMenu }: RoutineCardProps) {
  const { routine, steps, allSteps, complete } = item
  const { area, areaName, areaIcon } = areaOf(item.area)
  const answered = steps.filter(({ state }) => state !== 'open').length
  const started = answered > 0
  return (
    <div data-area={area} className={cx('relative h-full', complete && '[--ink:var(--on-area)]')}>
      <Link
        to="/routines/$id"
        params={{ id: routine.id }}
        className={cx(
          'pressable flex h-full min-h-39.5 flex-col justify-between gap-4 rounded-lg p-pad-md text-ink',
          complete ? 'bg-area' : 'bg-area-tint',
        )}
      >
        <span className="flex min-h-7 items-center">
          <AreaIcon area={area} icon={areaIcon} label={areaName} size="sm" />
        </span>
        <span className="flex flex-col gap-1">
          <span className="line-clamp-4 break-words font-bold text-title">{routine.name}</span>
          <span className="break-words font-semibold text-label">{planWords(item, weekStart)}</span>
        </span>
        <span className="flex flex-col gap-2 font-semibold text-label">
          <span className="flex items-center gap-1.5">
            {complete && <Check aria-hidden className="size-5 shrink-0" strokeWidth={2.8} />}
            <Roll>{started ? progressWords(item) : stepsWords(allSteps.length)}</Roll>
            {complete && <span className="sr-only">Done</span>}
          </span>
          {started && !complete && <FillBar value={(answered / steps.length) * 100} />}
        </span>
      </Link>
      <button
        type="button"
        aria-label={`More for ${routine.name}`}
        title="More"
        onClick={onMenu}
        className={cx(iconButtonClass, 'absolute! top-2 right-2')}
      >
        <Ellipsis aria-hidden className="size-6" strokeWidth={2} />
      </button>
    </div>
  )
}
