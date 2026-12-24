import type { MilestoneNode } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { isFinished, moveStep } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { useId } from 'react'
import { showProblem } from '../problem'
import { AddSteps } from './add-steps'
import { useStatus } from './change'
import { useStepList } from './context'
import { SmallLine } from './small-line'
import { StepMark } from './step-mark'
import { Tasks } from './tasks'
import { type Order, OrderButtons, Toggle } from './toggle'
import { milestoneLine, taskCount } from './words'

/** Milestones as stops on a path, in the user's own order. */
export function Milestones({ nodes, label }: { nodes: MilestoneNode[]; label: string }) {
  const { milestones } = useData()
  const { isShown } = useStepList()
  const shown = nodes.filter(({ milestone }) => isShown(milestone))
  const ids = shown.map(({ milestone }) => milestone.id)
  const move = (id: string, by: 1 | -1) => {
    const all = nodes.map(({ milestone }) => milestone.id)
    milestones.setOrder(moveStep(all, ids, id, by)).catch(showProblem)
  }
  if (shown.length === 0) return null
  return (
    <ul aria-label={label}>
      {shown.map((node, index) => (
        <Stop
          key={node.milestone.id}
          node={node}
          order={{
            isFirst: index === 0,
            isLast: index === shown.length - 1,
            onMove: (by) => move(node.milestone.id, by),
          }}
        />
      ))}
    </ul>
  )
}

function Stop({ node, order }: { node: MilestoneNode; order: Order }) {
  const { milestone, progress, tasks } = node
  const { id, title, status } = milestone
  const { today, ordering, isOpen, setOpen } = useStepList()
  const { tickMilestone } = useStatus()
  const inside = useId()
  const finished = isFinished(milestone)
  const open = !ordering && isOpen(id)
  const { done, total } = taskCount(tasks)
  return (
    <li className="@container relative">
      {!order.isLast && (
        <span
          aria-hidden
          className={cx(
            'absolute top-9 -bottom-2 left-3.25 w-0.5',
            status === 'completed' ? 'bg-area' : 'bg-line',
          )}
        />
      )}
      <div className="flex flex-wrap items-start">
        <span className="focus-ring-within relative -ml-2 grid size-11 shrink-0 place-items-center rounded-md">
          <StepMark
            state={status === 'completed' ? 'done' : status === 'cancelled' ? 'cancelled' : 'open'}
            progress={progress}
          />
          {status !== 'cancelled' && (
            <input
              type="checkbox"
              aria-label={title}
              checked={status === 'completed'}
              onChange={() => void tickMilestone(milestone, total - done)}
              className="absolute inset-0 size-full cursor-pointer appearance-none outline-none"
            />
          )}
        </span>
        <Link
          to="/goals/milestones/$id"
          params={{ id }}
          className="pressable @max-[13rem]:order-last flex min-h-11 min-w-0 flex-1 @max-[13rem]:basis-full flex-col justify-center rounded-md px-1 py-2"
        >
          <span className={cx('break-words leading-tight', finished ? 'text-muted' : 'font-bold')}>
            {title}
          </span>
          <SmallLine line={milestoneLine(node, today)} />
        </Link>
        <span className="@max-[13rem]:ml-auto -mr-2.5">
          {ordering ? (
            <OrderButtons name={title} order={order} />
          ) : (
            <Toggle
              name={title}
              open={open}
              controls={inside}
              onToggle={() => setOpen(id, !open)}
            />
          )}
        </span>
      </div>
      <div id={inside} hidden={!open} className="@min-[13rem]:pl-10 pb-3">
        {open && (
          <div className="animate-fade-in">
            <Tasks nodes={tasks} label={`Tasks in ${title}`} />
            {!finished && <AddSteps parent={{ type: 'milestones', id }} name={title} />}
          </div>
        )}
      </div>
    </li>
  )
}
