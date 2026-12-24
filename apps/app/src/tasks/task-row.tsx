import type { TaskSummary } from '@goalwren/data'
import { useToday } from '@goalwren/data/react'
import type { TaskGroup } from '@goalwren/domain'
import { AreaIcon, cx, Roll } from '@goalwren/ui/components'
import { ClockAlert, Flag } from 'lucide-react'
import { memo, type ReactNode } from 'react'
import { areaOf } from '../habits/area'
import { sameItem } from './same'
import { TickBox } from './tick-box'
import { useTaskTicks } from './ticks'
import { PRIORITIES, whenWords } from './words'

type TaskRowProps = {
  item: Pick<TaskSummary, 'task' | 'goal' | 'area' | 'checklist'>
  /** Opens the task. */
  onOpen: (id: string) => void
  /** Names the goal under the task. Leave it out where the goal is clear already. */
  showGoal?: boolean
  /** The date heading it is under, if there is one. */
  under?: TaskGroup
  /** Only the name, while the order is being changed. */
  brief?: boolean
}

/** One task in any list. It ticks itself, and a tap beside the tick opens it. */
export const TaskRow = memo(
  function TaskRow({ item, onOpen, showGoal, under, brief }: TaskRowProps) {
    const { task } = item
    const { isDone, setDone } = useTaskTicks(task)
    const done = isDone(task)
    const { area } = areaOf(item.area)
    return (
      <div data-area={area} className="flex items-start gap-1">
        <div className="-ml-2 pt-1.5">
          <TickBox
            label={task.title}
            checked={done}
            onChange={(next) => setDone(task, next, true)}
          />
        </div>
        <button
          type="button"
          onClick={() => onOpen(task.id)}
          className="pressable -outline-offset-3 min-h-14 min-w-0 flex-1 rounded-md px-2 py-3 text-left"
        >
          <span
            className={cx(
              'line-clamp-2 break-words font-semibold leading-snug',
              done && 'text-muted',
              task.status === 'cancelled' && 'text-muted line-through',
            )}
          >
            {task.title}
          </span>
          {!brief && <Facts item={item} done={done} showGoal={showGoal} under={under} />}
        </button>
      </div>
    )
  },
  (a, b) =>
    a.onOpen === b.onOpen &&
    a.showGoal === b.showGoal &&
    a.under === b.under &&
    a.brief === b.brief &&
    sameItem(a.item, b.item),
)

type FactsProps = Omit<TaskRowProps, 'onOpen' | 'brief'> & { done: boolean }

/** The quiet line under the name: only what the task really has. */
function Facts({ item, done, showGoal, under }: FactsProps) {
  const { task, goal, checklist } = item
  const today = useToday()
  const { area, areaName, areaIcon } = areaOf(item.area)
  // Under a date heading a ticked task is about to leave, and keeps its words until then.
  const open = (task.status === 'todo' && !done) || under !== undefined
  const overdue = open && today && task.dueDate && task.dueDate < today
  // Right after a tick, storage may not know yet that it is done.
  const when = today && (open || task.status !== 'todo') && whenWords(task, today, under)
  return (
    <span className="mt-0.5 line-clamp-2 break-words text-label text-muted empty:hidden">
      {showGoal && (goal || item.area) && (
        <Fact>
          <span className="mr-1 inline-block align-[-0.2em] [&>svg]:size-4">
            <AreaIcon area={area} icon={areaIcon} label={goal ? areaName : undefined} size="sm" />
          </span>
          {goal?.title ?? areaName}
        </Fact>
      )}
      {when && (
        <Fact whole strong={Boolean(overdue) && !done}>
          {overdue && (
            <ClockAlert
              aria-hidden
              className="mr-1 inline size-4 align-[-0.2em]"
              strokeWidth={2.2}
            />
          )}
          {when}
        </Fact>
      )}
      {checklist.total > 0 && (
        <Fact>
          <Roll>{`${checklist.done} of ${checklist.total}`}</Roll>
        </Fact>
      )}
      {open && Boolean(task.priority) && (
        <Fact whole>
          <Flag aria-hidden className="mr-1 inline size-3.5 align-[-0.15em]" strokeWidth={2.4} />
          {PRIORITIES[task.priority ?? 0]}
          <span className="sr-only"> priority</span>
        </Fact>
      )}
    </span>
  )
}

type FactProps = {
  strong?: boolean
  /** Keeps an icon and its words on one line. */
  whole?: boolean
  children: ReactNode
}

const Fact = ({ strong, whole, children }: FactProps) => (
  <span className="not-first:before:content-['_·_']">
    <span className={cx(strong && 'font-semibold text-ink', whole && 'whitespace-nowrap')}>
      {children}
    </span>
  </span>
)
