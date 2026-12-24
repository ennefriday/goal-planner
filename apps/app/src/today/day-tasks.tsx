import type { TaskOnDay } from '@goalwren/data'
import { type Day, dateWords, timeWords } from '@goalwren/domain'
import { Row, RowList } from '@goalwren/ui/components'
import { ChevronRight } from 'lucide-react'
import { memo, useId } from 'react'
import { areaOf } from '../habits/area'
import { sameItem } from '../tasks/same'

type Actions = {
  onTick: (task: TaskOnDay['task'], done: boolean, tell?: boolean) => void
  /** Press and hold. */
  onHold: (id: string) => void
}
type DayTasksProps = Actions & { tasks: TaskOnDay[]; day: Day; today: Day }

/** The day's tasks, below the habits. They tick and open the same way. */
export function DayTasks({ tasks, day, today, onTick, onHold }: DayTasksProps) {
  const heading = useId()
  return (
    <section aria-labelledby={heading} data-glide="tasks">
      <h2 id={heading} className="pb-3 font-bold text-title">
        Tasks
      </h2>
      <RowList label="Tasks">
        {tasks.map((item) => (
          <TaskItem
            key={item.task.id}
            item={item}
            day={day}
            today={today}
            onTick={onTick}
            onHold={onHold}
          />
        ))}
      </RowList>
    </section>
  )
}

const TaskItem = memo(
  function TaskItem({ item, day, today, onTick, onHold }: TaskItemProps) {
    const { task, goal, checklist, state } = item
    const { dueDate, dueTime } = task
    const done = state === 'done'
    const late = dueDate !== null && dueDate < today
    // Once it is no longer done, a task without this date has no place on this day.
    const leaves = done && (day !== today || dueDate === null || dueDate > today)
    return (
      <Row
        {...areaOf(item.area)}
        name={task.title}
        time={
          // Also once ticked, so that the row keeps its height.
          late
            ? dateWords(dueDate, today)
            : dueDate === day && dueTime
              ? timeWords(dueTime)
              : undefined
        }
        detail={[goal?.title, checklist.total > 0 && `${checklist.done} of ${checklist.total}`]
          .filter(Boolean)
          .join(' · ')}
        starred={item.isTop}
        state={done ? 'done' : late ? 'overdue' : 'todo'}
        onToggle={() => onTick(task, !done, leaves)}
        more={{
          label: `Open ${task.title}`,
          icon: ChevronRight,
          onSelect: () => onHold(task.id),
        }}
      />
    )
  },
  (a, b) =>
    a.day === b.day &&
    a.today === b.today &&
    a.onTick === b.onTick &&
    a.onHold === b.onHold &&
    a.item.state === b.item.state &&
    a.item.isTop === b.item.isTop &&
    sameItem(a.item, b.item),
)
type TaskItemProps = Actions & { item: TaskOnDay; day: Day; today: Day }
