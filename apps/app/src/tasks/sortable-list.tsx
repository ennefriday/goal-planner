import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  type Modifier,
  MouseSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { tapFeedback } from '@goalwren/platform/haptics'
import { cx } from '@goalwren/ui/components'
import { type HTMLAttributes, type ReactNode, useMemo, useState } from 'react'
import { useWishes } from '../wishes'

/** What makes an element the place to drag by. */
export type Grip = Pick<
  ReturnType<typeof useSortable>,
  'setActivatorNodeRef' | 'listeners' | 'isDragging'
>

export type MoveBy = (id: string, by: 1 | -1) => void

type SortableListProps<T> = {
  label: string
  items: T[]
  idOf: (item: T) => string
  nameOf: (item: T) => string
  /** Saves the new order. */
  onMove: (id: string, ids: string[]) => Promise<void>
  /**
   * `row` lifts a whole row: after a short hold with a finger, so that scrolling still works, or at once with a
   * mouse. `grip` uses the grip that `children` places in the row.
   */
  liftBy: 'row' | 'grip'
  children: (item: T, at: { index: number; count: number }, move: MoveBy, grip: Grip) => ReactNode
}

const upAndDown: Modifier = ({ transform }) => ({ ...transform, x: 0 })

// The library reads out ids. We say the name and the new place ourselves.
const silent = () => undefined
const SILENT = {
  announcements: {
    onDragStart: silent,
    onDragOver: silent,
    onDragEnd: silent,
    onDragCancel: silent,
  },
}

/** A list the user can put in order, by dragging or with `move`. The new order shows before it is saved. */
export function SortableList<T>(props: SortableListProps<T>) {
  const { label, items, idOf, nameOf, onMove, liftBy, children } = props
  const { wishes, ask } = useWishes<string[]>(items)
  const [said, setSaid] = useState('')
  const rowSensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
  )
  const gripSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  )

  const wished = wishes.order?.value
  const shown = useMemo(() => {
    if (!wished) return items
    const place = new Map(wished.map((id, index) => [id, index]))
    const placeOf = (item: T) => place.get(idOf(item)) ?? wished.length
    return items.toSorted((a, b) => placeOf(a) - placeOf(b))
  }, [items, wished, idOf])
  const ids = useMemo(() => shown.map(idOf), [shown, idOf])

  const put = (id: string, to: number) => {
    const from = ids.indexOf(id)
    const item = shown[from]
    if (!item || to < 0 || to >= ids.length || to === from) return
    const next = arrayMove(ids, from, to)
    void ask('order', next, () => onMove(id, next))
    setSaid(`${nameOf(item)}, ${to + 1} of ${ids.length}`)
  }
  const move: MoveBy = (id, by) => put(id, ids.indexOf(id) + by)
  const drop = ({ active, over }: DragEndEvent) => {
    if (over) put(String(active.id), ids.indexOf(String(over.id)))
  }

  return (
    <DndContext
      sensors={liftBy === 'row' ? rowSensors : gripSensors}
      collisionDetection={closestCenter}
      modifiers={[upAndDown]}
      accessibility={SILENT}
      onDragStart={tapFeedback}
      onDragEnd={drop}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul aria-label={label}>
          {shown.map((item, index) => (
            <Item key={idOf(item)} id={idOf(item)} byRow={liftBy === 'row'}>
              {(grip) => children(item, { index, count: ids.length }, move, grip)}
            </Item>
          ))}
        </ul>
      </SortableContext>
      <p role="status" className="sr-only">
        {said}
      </p>
    </DndContext>
  )
}

type ItemProps = { id: string; byRow: boolean; children: (grip: Grip) => ReactNode }

function Item({ id, byRow, children }: ItemProps) {
  const { setNodeRef, transform, transition, ...grip } = useSortable({
    id,
    transition: { duration: 200, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
  })
  const hold: HTMLAttributes<HTMLElement> = byRow ? { ...grip.listeners } : {}
  return (
    <li
      ref={setNodeRef}
      {...hold}
      style={{
        transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined,
        transition,
      }}
      className={cx(
        'relative border-line not-first:border-t',
        byRow && 'select-none [-webkit-touch-callout:none]',
        grip.isDragging && 'z-10 rounded-md border-transparent! bg-bg shadow-float',
      )}
    >
      {children(grip)}
    </li>
  )
}
