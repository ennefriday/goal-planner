import type { PlanNode } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { isFinished, moveStep } from '@goalwren/domain'
import { cx, ProgressBar } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { useId } from 'react'
import { showProblem } from '../problem'
import { AddSteps } from './add-steps'
import { useStepList } from './context'
import { Milestones } from './milestones'
import { OtherTasks } from './other-tasks'
import { SmallLine } from './small-line'
import { type Order, OrderButtons, Toggle } from './toggle'
import { planLine } from './words'

/** A goal's plans, each with its own milestones and tasks, in the user's own order. */
export function Plans({ nodes }: { nodes: PlanNode[] }) {
  const { plans } = useData()
  const { isShown } = useStepList()
  const shown = nodes.filter(({ plan }) => isShown(plan))
  const ids = shown.map(({ plan }) => plan.id)
  const move = (id: string, by: 1 | -1) => {
    const all = nodes.map(({ plan }) => plan.id)
    plans.setOrder(moveStep(all, ids, id, by)).catch(showProblem)
  }
  if (shown.length === 0) return null
  return (
    <ul aria-label="Plans" className="flex flex-col gap-2.5">
      {shown.map((node, index) => (
        <PlanItem
          key={node.plan.id}
          node={node}
          order={{
            isFirst: index === 0,
            isLast: index === shown.length - 1,
            onMove: (by) => move(node.plan.id, by),
          }}
        />
      ))}
    </ul>
  )
}

function PlanItem({ node, order }: { node: PlanNode; order: Order }) {
  const { plan, progress, milestones, tasks } = node
  const { id, title } = plan
  const { today, area, ordering, isOpen, setOpen } = useStepList()
  const inside = useId()
  const finished = isFinished(plan)
  const open = isOpen(id)
  return (
    <li data-glide={id}>
      <div
        className={cx(
          'flex items-start rounded-lg',
          finished
            ? 'bg-surface text-muted'
            : plan.status === 'on_hold'
              ? 'bg-surface'
              : 'bg-area-tint',
        )}
      >
        <Link
          to="/goals/plans/$id"
          params={{ id }}
          className="pressable flex min-w-0 flex-1 flex-col gap-2 rounded-lg py-3.5 pr-2 pl-pad-md"
        >
          <div>
            <p className="line-clamp-3 break-words font-bold text-title">{title}</p>
            <SmallLine line={planLine(node, today)} strong={!finished} />
          </div>
          {!finished && (
            // On the tint, the empty part of the bar has to be the page's own colour.
            <div className="[&_[role=progressbar]]:bg-bg">
              <ProgressBar label={`Progress of ${title}`} value={progress} area={area} />
            </div>
          )}
        </Link>
        <span className="pt-1.5">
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
      <div id={inside} hidden={!open} className="pt-2 pb-4">
        {open && (
          <div className="animate-fade-in">
            <Milestones nodes={milestones} label={`Milestones in ${title}`} />
            <OtherTasks nodes={tasks} after={milestones} label={`Tasks in ${title}`} />
            {!finished && !ordering && <AddSteps parent={{ type: 'plans', id }} name={title} />}
          </div>
        )}
      </div>
    </li>
  )
}
