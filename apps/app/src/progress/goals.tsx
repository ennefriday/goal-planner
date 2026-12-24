import type { GoalOver } from '@goalwren/data'
import { addDays, type Day, dayWords, type Period, soFar } from '@goalwren/domain'
import { AreaBadge, Skeleton } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { Check, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { LineChart } from '../goals/line-chart'
import { ShowAll } from '../goals/section'
import { areaOf } from '../habits/area'
import { LiveBlock } from './block'
import { type BlockProps, nothingIn } from './blocks'
import { ComingUp } from './goals-coming-up'

/** This many lines before "Show all". */
const FEW = 6

/** Each goal in progress with its line and how far it moved, and what is due next. */
export function GoalsBlock({ span, today }: BlockProps) {
  const [all, setAll] = useState(false)
  return (
    <LiveBlock
      title="Goals"
      counted="How far a goal moved is its percentage at the end of this time, less the one it started with. Adding steps can lower it."
      read={async (data) => ({
        span,
        today,
        goals: await data.progressWork.goals(span, all ? undefined : FEW),
        // What is due says nothing about a time that is over.
        due: span.end < today ? [] : await data.progressWork.comingUp(),
      })}
      deps={[span.start, span.unit, today, all]}
      wait={
        <div className="tile-grid">
          <Skeleton shape="tile" />
          <Skeleton shape="tile" />
        </div>
      }
      empty={({ goals, due, ...shown }) =>
        goals.length + due.length === 0 &&
        nothingIn(shown, 'A goal shows its line here once its first step is done.')
      }
    >
      {({ goals, due, ...shown }) => {
        const { start, end } = soFar(shown.span, shown.today) ?? shown.span
        // A line starts with what the goal had on the evening before.
        const period = { start: addDays(start, -1), end }
        return (
          <div className="flex flex-col gap-8">
            {goals.length > 0 && (
              <Lines
                goals={goals}
                period={period}
                today={shown.today}
                all={all}
                onAll={() => setAll(true)}
              />
            )}
            {due.length > 0 && <ComingUp due={due} today={shown.today} />}
          </div>
        )
      }}
    </LiveBlock>
  )
}

type LinesProps = {
  goals: readonly GoalOver[]
  period: Period
  today: Day
  all: boolean
  onAll: () => void
}

function Lines({ goals, period, today, all, onAll }: LinesProps) {
  const shown = all ? goals : goals.slice(0, FEW)
  return (
    <div>
      <ul
        aria-label="Goals in progress"
        className="grid grid-cols-1 gap-x-8 gap-y-7 desk:grid-cols-2"
      >
        {shown.map((item) => (
          <li key={item.goal.id} className="min-w-0">
            {item.completedOn ? (
              <Completed item={item} day={item.completedOn} />
            ) : (
              <Moved item={item} period={period} today={today} />
            )}
          </li>
        ))}
      </ul>
      {shown.length < goals.length && (
        <div className="pt-4">
          <ShowAll count={goals.length} onClick={onAll} />
        </div>
      )}
    </div>
  )
}

/** "+12%", or in plain words why it is lower. */
function movedWords({ moved, added }: GoalOver): string {
  if (moved === null) return 'No steps yet'
  if (moved === 0) return 'No change'
  if (moved > 0) return `+${moved}%`
  const lower = `−${-moved}%`
  return added > 0 ? `${lower}, with ${added} new step${added === 1 ? '' : 's'}` : lower
}

function Moved({ item, period, today }: { item: GoalOver; period: Period; today: Day }) {
  const { goal, line } = item
  const { area, areaIcon } = areaOf(item.area)
  return (
    <div data-area={area} className="flex flex-col gap-2">
      <Link
        to="/goals/$id"
        params={{ id: goal.id }}
        className="pressable -mx-2 flex min-h-12 items-center gap-3 rounded-md px-2 py-1"
      >
        <AreaBadge area={area} icon={areaIcon} size="sm" />
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
          <span className="line-clamp-2 min-w-0 break-words font-bold leading-tight">
            {goal.title}
          </span>
          <span className="font-extrabold">{movedWords(item)}</span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" strokeWidth={2} />
      </Link>
      <LineChart
        days={line}
        period={period}
        today={today}
        label={`Progress of ${goal.title}`}
        small
      />
    </div>
  )
}

/** Solid in its colour, as a completed goal is everywhere. */
function Completed({ item: { goal, area: category }, day }: { item: GoalOver; day: Day }) {
  const { area } = areaOf(category)
  return (
    <Link
      to="/goals/$id"
      params={{ id: goal.id }}
      data-area={area}
      className="pressable isolate flex h-full min-h-32 flex-col justify-between gap-4 overflow-hidden rounded-lg bg-area-tint p-pad-md text-on-area"
    >
      <span aria-hidden className="fill -z-1 absolute inset-0 animate-reward-fill bg-area" />
      <span className="flex items-start justify-between gap-3">
        <span className="line-clamp-3 min-w-0 break-words font-bold text-title">{goal.title}</span>
        <Check aria-hidden className="size-9 shrink-0 animate-reward-tick" strokeWidth={2.8} />
      </span>
      <span className="font-semibold">
        Completed on {dayWords(day, { day: 'numeric', month: 'long' })}
      </span>
    </Link>
  )
}
