import { useLive, useToday } from '@goalwren/data/react'
import {
  type Day,
  type Span,
  type SpanUnit,
  soFar,
  spanName,
  spanOf,
  stepSpan,
} from '@goalwren/domain'
import {
  ErrorState,
  IconButton,
  Loading,
  SegmentedControl,
  Skeleton,
} from '@goalwren/ui/components'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { BadgesBlock } from '../badges/section'
import { ReviewOnProgress } from '../review/card'
import { Screen } from '../shell/screen'
import { GoalsBlock } from './goals'
import { MoodBlock } from './mood'
import { TasksBlock } from './tasks'

const UNITS: { value: SpanUnit; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

/** What was done, counted as docs/ANALYTICS.md says. One switch sets the time for all of it. */
export function ProgressPage() {
  const today = useToday()
  const { value: profile, error } = useLive((data) => data.profile.get(), [])
  const { unit = 'week', on } = useSearch({ from: '/progress' })
  const navigate = useNavigate({ from: '/progress' })
  if (error) {
    return (
      <Screen title="Progress">
        <ErrorState title="Your progress couldn’t open" onRetry={() => location.reload()}>
          Nothing is lost. Everything is still on this device.
        </ErrorState>
      </Screen>
    )
  }
  if (!today || !profile) {
    return (
      <Screen title="Progress" waiting>
        <Loading>
          <Skeleton shape="row" />
        </Loading>
      </Screen>
    )
  }
  const { weekStart } = profile
  const now = spanOf(today, unit, weekStart)
  const span = on && on < today ? spanOf(on, unit, weekStart) : now
  /** The switch and the arrows change this screen and don't add to the way back. */
  const show = (next: { unit: SpanUnit; on: Day }) =>
    void navigate({
      search: { unit: next.unit, ...(next.on < today && { on: next.on }) },
      replace: true,
    })
  const step = (by: 1 | -1) => {
    const next: Span = stepSpan(span, by, weekStart)
    show({ unit, on: next.start <= today && today <= next.end ? today : next.start })
  }
  return (
    <Screen title="Progress">
      <ReviewOnProgress today={today} />
      <div className="flex max-w-md flex-col gap-3 pb-8">
        <SegmentedControl
          label="Time"
          hideLabel
          options={UNITS}
          value={unit}
          // A week near the end of a month is in the month it ends in, up to today.
          onChange={(next) => show({ unit: next, on: soFar(span, today)?.end ?? today })}
        />
        <div className="-mx-2.5 flex items-center justify-between gap-2">
          <IconButton icon={ChevronLeft} label="Earlier" onClick={() => step(-1)} />
          <p role="status" className="text-center font-bold">
            {spanName(span, today)}
          </p>
          <IconButton
            icon={ChevronRight}
            label="Later"
            disabled={span.start >= now.start}
            onClick={() => step(1)}
          />
        </div>
      </div>
      <div className="flex flex-col gap-12">
        <GoalsBlock span={span} today={today} weekStart={weekStart} />
        <TasksBlock span={span} today={today} weekStart={weekStart} />
        <MoodBlock span={span} today={today} weekStart={weekStart} />
        <BadgesBlock />
      </div>
    </Screen>
  )
}
