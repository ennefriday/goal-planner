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
  EmptyState,
  ErrorState,
  IconButton,
  Loading,
  SegmentedControl,
  Skeleton,
} from '@goalwren/ui/components'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BadgesBlock } from '../badges/section'
import { ReviewOnProgress } from '../review/card'
import { Screen } from '../shell/screen'
import { AreasBlock } from './areas'
import type { BlockProps } from './blocks'
import { DoneBlock } from './done'
import { GoalsBlock } from './goals'
import { HabitsBlock } from './habits'
import { MoodBlock } from './mood'
import { TasksBlock } from './tasks'
import { YearBlock } from './year'

const UNITS: { value: SpanUnit; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

/** In milliseconds. By then the first numbers are on the screen, also on a slow phone. */
const FIRST_THINGS = 1000

/** Years of history take a second to read, so that is done before someone asks for another year. */
function ReadAhead() {
  const [isTime, setIsTime] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setIsTime(true), FIRST_THINGS)
    return () => clearTimeout(timer)
  }, [])
  useLive(async (data) => isTime && data.progress.readAhead(), [isTime])
  return null
}

/** What was done, counted as docs/ANALYTICS.md says. One switch sets the time for all of it. */
export function ProgressPage() {
  const today = useToday()
  const { value: profile, error } = useLive((data) => data.profile.get(), [])
  const { value: ready } = useLive((data) => data.progress.ready(), [])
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
  if (!today || !profile || ready === undefined) {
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
      search: (now) => ({ ...now, unit: next.unit, on: next.on < today ? next.on : undefined }),
      replace: true,
    })
  const step = (by: 1 | -1) => {
    const next: Span = stepSpan(span, by, weekStart)
    show({ unit, on: next.start <= today && today <= next.end ? today : next.start })
  }
  const block: BlockProps = { span, today, weekStart }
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
        <div className="@container -mx-2.5">
          {/* With large text on a small phone the name takes a line of its own. */}
          <div className="flex @max-[12rem]:flex-wrap items-center justify-between gap-x-2">
            <IconButton icon={ChevronLeft} label="Earlier" onClick={() => step(-1)} />
            <p
              role="status"
              className="@max-[12rem]:-order-1 @max-[12rem]:basis-full text-center font-bold"
            >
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
      </div>
      <div className="flex flex-col gap-12">
        {ready ? (
          <>
            <DoneBlock {...block} />
            <YearBlock {...block} />
            <HabitsBlock {...block} />
            <GoalsBlock {...block} />
            <TasksBlock {...block} />
            <MoodBlock {...block} />
            <AreasBlock {...block} />
            <ReadAhead />
          </>
        ) : (
          <EmptyState>Your history is still on its way to this device.</EmptyState>
        )}
        <BadgesBlock />
      </div>
    </Screen>
  )
}
