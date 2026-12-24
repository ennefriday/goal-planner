import type { GoalSummary } from '@goalwren/data'
import type { Day } from '@goalwren/domain'
import { AreaIcon, cx } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { Check, ClockAlert, Pause } from 'lucide-react'
import { areaOf } from '../habits/area'
import { FillBar } from './fill-bar'
import { isLate, type Look, lookOf, timeWords } from './words'

type GoalItemProps = { item: GoalSummary; today: Day }

const COLOURS: Record<Look, string> = {
  open: 'bg-area-tint text-ink',
  done: 'bg-area text-on-area',
  resting: 'bg-surface text-muted',
}

function Mark({ look }: { look: Look }) {
  if (look === 'done') return <Check aria-hidden className="size-7" strokeWidth={2.8} />
  if (look === 'resting') return <Pause aria-hidden className="size-5" strokeWidth={2.4} />
  return null
}

function Time({ item: { goal }, today }: GoalItemProps) {
  const words = timeWords(goal, today)
  if (!words) return null
  return (
    <span className="min-w-0 break-words">
      {isLate(goal, today) && (
        <ClockAlert aria-hidden className="mr-1 inline size-4 align-[-0.15em]" strokeWidth={2.4} />
      )}
      {words}
    </span>
  )
}

const percentWords = (progress: number | null) =>
  progress === null ? 'No steps yet' : `${progress}%`

/** A goal as a card in its area's colour: pale while it is open, solid once it is completed. */
export function GoalCard({ item, today }: GoalItemProps) {
  const { goal, progress } = item
  const { area, areaName } = areaOf(item.area)
  const look = lookOf(goal)
  return (
    <Link
      to="/goals/$id"
      params={{ id: goal.id }}
      data-area={area}
      className={cx(
        'pressable flex h-full min-h-39.5 flex-col justify-between gap-4 rounded-lg p-pad-md',
        COLOURS[look],
      )}
    >
      {/* The name comes first for screen readers and sits in the middle on screen. */}
      <span className="order-2 line-clamp-4 break-words font-bold text-title">{goal.title}</span>
      <span className="order-1 flex min-h-7 items-center justify-between gap-2">
        <AreaIcon area={area} label={areaName} size="sm" />
        <Mark look={look} />
      </span>
      <span className="order-3 mt-auto flex flex-col gap-2 font-semibold text-label">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          {look !== 'done' && <span className="font-extrabold">{percentWords(progress)}</span>}
          <Time item={item} today={today} />
        </span>
        {look !== 'done' && <FillBar value={progress ?? 0} resting={look === 'resting'} />}
      </span>
    </Link>
  )
}

/** The same as one line of a list. `brief` leaves only the name, while the order is being changed. */
export function GoalLine({ item, today, brief }: GoalItemProps & { brief?: boolean }) {
  const { goal, progress } = item
  const { area, areaName } = areaOf(item.area)
  const look = lookOf(goal)
  return (
    <Link
      to="/goals/$id"
      params={{ id: goal.id }}
      data-area={area}
      className="pressable -mx-2 grid grid-cols-[auto_1fr] items-center gap-x-3 rounded-md px-2 py-3.5 aria-[current=page]:bg-surface"
    >
      <span className={cx('grid size-10 place-items-center self-start rounded-sm', COLOURS[look])}>
        {look === 'done' ? (
          <Check role="img" aria-label={areaName} className="size-6" strokeWidth={3} />
        ) : (
          <AreaIcon area={area} label={areaName} />
        )}
      </span>
      <span className="grid min-w-0 @min-[36rem]:grid-cols-[1fr_16rem] items-center gap-x-6 gap-y-2">
        <span className="line-clamp-2 break-words font-bold leading-tight">{goal.title}</span>
        {!brief && (
          <span className="flex flex-col gap-1.5 text-label text-muted">
            <span className="flex flex-wrap justify-between gap-x-3">
              {look !== 'done' && (
                <span className="font-bold text-ink">{percentWords(progress)}</span>
              )}
              <Time item={item} today={today} />
            </span>
            {look !== 'done' && (
              <FillBar value={progress ?? 0} resting={look === 'resting'} onPage />
            )}
          </span>
        )}
      </span>
    </Link>
  )
}
