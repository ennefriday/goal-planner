import type { TaskGroups, TaskSummary } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import type { TaskGroup } from '@goalwren/domain'
import { IconButton, Roll } from '@goalwren/ui/components'
import { ArrowDown, ArrowUp, ClockAlert } from 'lucide-react'
import { memo, useCallback, useId } from 'react'
import { type RowOf, SortableList } from './sortable-list'
import { TaskRow } from './task-row'
import { GROUP_NAMES } from './words'

const idOf = ({ task }: TaskSummary) => task.id
const nameOf = ({ task }: TaskSummary) => task.title

type GroupsProps = {
  groups: TaskGroups
  /** Shows buttons to move tasks up and down. */
  ordering: boolean
  onOpen: (id: string) => void
  onMoved: () => void
}

export function Groups({ groups, ordering, onOpen, onMoved }: GroupsProps) {
  const data = useData()
  const move = useCallback(
    (id: string, ids: string[]) => {
      onMoved()
      return data.tasks.move(id, ids)
    },
    [data, onMoved],
  )
  return (
    <div className="flex flex-col gap-7">
      {groups.map(
        ({ group, items }) =>
          items.length > 0 && (
            <Group
              key={group}
              group={group}
              items={items}
              ordering={ordering}
              onOpen={onOpen}
              onMove={move}
            />
          ),
      )}
    </div>
  )
}

type GroupProps = Pick<GroupsProps, 'ordering' | 'onOpen'> & {
  group: TaskGroup
  items: TaskSummary[]
  onMove: (id: string, ids: string[]) => Promise<void>
}

const Group = memo(function Group({ group, items, ordering, onOpen, onMove }: GroupProps) {
  const heading = useId()
  const row = useCallback(
    ({ item, index, count, move }: RowOf<TaskSummary>) => (
      <div className="flex items-start">
        <div className="min-w-0 flex-1">
          <TaskRow item={item} onOpen={onOpen} showGoal under={group} brief={ordering} />
        </div>
        {ordering && count > 1 && (
          <div className="-mr-2.5 flex shrink-0 pt-1.5">
            <IconButton
              icon={ArrowUp}
              label={`Move ${item.task.title} up`}
              disabled={index === 0}
              onClick={() => move(item.task.id, -1)}
            />
            <IconButton
              icon={ArrowDown}
              label={`Move ${item.task.title} down`}
              disabled={index === count - 1}
              onClick={() => move(item.task.id, 1)}
            />
          </div>
        )}
      </div>
    ),
    [group, ordering, onOpen],
  )
  return (
    <section aria-labelledby={heading} data-glide={group}>
      <h2 id={heading} className="flex items-center gap-2 pb-1 font-bold text-title">
        {group === 'overdue' && (
          <ClockAlert aria-hidden className="size-5 shrink-0" strokeWidth={2.2} />
        )}
        {GROUP_NAMES[group]}
        <span className="font-semibold text-body text-muted">
          <Roll>{String(items.length)}</Roll>
        </span>
      </h2>
      <SortableList
        label={GROUP_NAMES[group]}
        items={items}
        idOf={idOf}
        nameOf={nameOf}
        onMove={onMove}
        liftBy="row"
      >
        {row}
      </SortableList>
    </section>
  )
})
