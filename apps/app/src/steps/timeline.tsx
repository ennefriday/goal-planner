import type { MilestoneNode } from '@goalwren/data'
import { aroundToday, shortDate } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useStepList } from './context'
import { SmallLine } from './small-line'
import { StepMark } from './step-mark'
import { timelineLine } from './words'

const ROW =
  'grid grid-cols-[4rem_auto_minmax(0,1fr)] @max-[15rem]:grid-cols-[auto_minmax(0,1fr)] gap-x-3'
const DATE = 'font-bold text-label @max-[15rem]:col-start-2'

/** Milestones by date, with today between what was due and what is ahead. Undated ones come apart. */
export function Timeline({ nodes }: { nodes: MilestoneNode[] }) {
  const { today } = useStepList()
  const counted = nodes.filter(({ milestone }) => milestone.status !== 'cancelled')
  const { before, ahead, undated } = aroundToday(
    counted,
    ({ milestone }) => milestone.dueDate,
    today,
  )
  const dated = before.length + ahead.length > 0
  return (
    <div className="@container">
      {dated ? (
        <ol aria-label="Milestones by date">
          {before.map((node) => (
            <Stop key={node.milestone.id} node={node} />
          ))}
          <Today isLast={ahead.length === 0} />
          {ahead.map((node, index) => (
            <Stop key={node.milestone.id} node={node} isLast={index === ahead.length - 1} />
          ))}
        </ol>
      ) : (
        <p className="pb-2 text-muted">Give a milestone a due date to see it on the timeline.</p>
      )}
      {undated.length > 0 && (
        <>
          <h3 className="pt-4 pb-1 font-bold text-label">No date</h3>
          <ul aria-label="Milestones without a date">
            {undated.map((node) => (
              <Stop key={node.milestone.id} node={node} isLast />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function Stop({ node, isLast }: { node: MilestoneNode; isLast?: boolean }) {
  const { today } = useStepList()
  const { milestone, progress } = node
  const { id, title, dueDate, status } = milestone
  const done = status === 'completed'
  return (
    <li>
      <Link
        to="/goals/milestones/$id"
        params={{ id }}
        className={cx(ROW, 'pressable -mx-2 rounded-md px-2 pt-2 pb-5')}
      >
        <span className={cx(DATE, 'pt-1', done && 'text-muted')}>
          {dueDate && shortDate(dueDate, today)}
        </span>
        <Path isLast={isLast}>
          <StepMark state={done ? 'done' : 'open'} progress={progress} />
        </Path>
        <span className="min-w-0 pt-1">
          <span
            className={cx('block break-words leading-tight', done ? 'text-muted' : 'font-bold')}
          >
            {title}
          </span>
          <SmallLine line={timelineLine(node, today)} />
        </span>
      </Link>
    </li>
  )
}

const Today = ({ isLast }: { isLast: boolean }) => (
  <li aria-current="date" className={cx(ROW, 'pt-1 pb-4')}>
    <span className={DATE}>Today</span>
    <Path isLast={isLast}>
      <span className="grid h-5 w-7 place-items-center">
        <span className="size-3 rounded-full bg-ink" />
      </span>
    </Path>
    <span aria-hidden className="mt-2.25 h-0.5 rounded-full bg-ink" />
  </li>
)

/** A stop, with the line to the next one under it. */
const Path = ({ isLast, children }: { isLast?: boolean; children: ReactNode }) => (
  <span className="relative">
    {children}
    {!isLast && <span aria-hidden className="absolute top-8 -bottom-6 left-3.25 w-0.5 bg-line" />}
  </span>
)
