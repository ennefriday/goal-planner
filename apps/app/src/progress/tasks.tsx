import type { TaskCounts } from '@goalwren/data'
import { numberWords } from '@goalwren/domain'
import { Roll, Skeleton } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { ChevronRight, ClockAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Bars } from './bars'
import { LiveBlock } from './block'
import { type BlockProps, nothingIn } from './blocks'

const noneIn = ({ bars }: TaskCounts) => bars.every(({ value }) => value === 0)

/** Finished tasks over time, and how it stands with the rest. */
export function TasksBlock({ span, today, weekStart }: BlockProps) {
  return (
    <LiveBlock
      title="Tasks"
      counted="A task counts on the day you finished it. On time means finished by its due date, and looks only at tasks that have one. Open and overdue are as they are now."
      read={async (data) => ({
        span,
        today,
        counts: await data.progressWork.tasks(span, weekStart),
      })}
      deps={[span.start, span.unit, today, weekStart]}
      wait={<Skeleton shape="tile" />}
      empty={({ counts, ...shown }) =>
        counts.open === 0 && noneIn(counts) && nothingIn(shown, 'Tasks you finish show up here.')
      }
    >
      {({ counts, ...shown }) => (
        <div className="flex max-w-2xl flex-col gap-4">
          {noneIn(counts) ? (
            <p className="text-muted">
              {shown.span.end < shown.today
                ? `None finished in this ${shown.span.unit}.`
                : `None finished yet this ${shown.span.unit}.`}
            </p>
          ) : (
            <Bars
              label="Finished tasks over time"
              unit={shown.span.unit}
              bars={counts.bars}
              today={shown.today}
              words={(value) => `${numberWords(value)} finished`}
            />
          )}
          <Counts counts={counts} over={shown.span.end < shown.today} />
        </div>
      )}
    </LiveBlock>
  )
}

type CountsProps = {
  counts: TaskCounts
  /** The period has ended, so what is as it is now says so. */
  over: boolean
}

function Counts({ counts: { onTime, open, overdue }, over }: CountsProps) {
  return (
    <ul className="flex flex-wrap gap-2.5">
      {onTime.of > 0 && (
        <li className={BOX}>
          <Count label="On time">{`${numberWords(onTime.count)} of ${numberWords(onTime.of)}`}</Count>
        </li>
      )}
      <li className={BOX}>
        <Tasks>
          <Count label={over ? 'Open now' : 'Open'}>{numberWords(open)}</Count>
        </Tasks>
      </li>
      <li className={BOX}>
        <Tasks>
          <Count label={over ? 'Overdue now' : 'Overdue'} late={overdue > 0}>
            {numberWords(overdue)}
          </Count>
        </Tasks>
      </li>
    </ul>
  )
}

const BOX = 'flex min-w-26 flex-1 basis-26'

const Tasks = ({ children }: { children: ReactNode }) => (
  <Link to="/goals/tasks" className="pressable flex w-full rounded-md">
    {children}
    <ChevronRight
      aria-hidden
      className="absolute top-3.5 right-2 size-4 text-muted"
      strokeWidth={2.4}
    />
  </Link>
)

type CountProps = { label: string; late?: boolean; children: string }

const Count = ({ label, late, children }: CountProps) => (
  <span className="flex w-full flex-col gap-0.5 rounded-md bg-surface p-3">
    <span className="font-extrabold text-heading leading-tight">
      <Roll>{children}</Roll>
    </span>
    <span className="flex items-center gap-1 font-semibold text-label text-muted">
      {late && <ClockAlert aria-hidden className="size-4 shrink-0 text-ink" strokeWidth={2.4} />}
      {label}
    </span>
  </span>
)
