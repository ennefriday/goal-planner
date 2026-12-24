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
import { cx, Glide } from '@goalwren/ui/components'
import { memo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useWishes } from '../wishes'

/** What makes an element the place to drag by. */
export type Grip = Pick<ReturnType<typeof useSortable>, 'setActivatorNodeRef' | 'listeners'>

export type MoveBy = (id: string, by: 1 | -1) => void

export type RowOf<T> = { item: T; index: number; count: number; move: MoveBy; grip: Grip }

type SortableListProps<T> = {
  label: string
  items: readonly T[]
  idOf: (item: T) => string
  nameOf: (item: T) => string
  /** Saves the new order. */
  onMove: (id: string, ids: string[]) => Promise<void>
  /**
   * `row` lifts a whole row: after a short hold with a finger, so that scrolling still works, or at once with a
   * mouse. `grip` uses the grip that `children` places in the row.
   */
  liftBy: 'row' | 'grip'
  /** Draws one row. */
  children: (row: RowOf<T>) => ReactNode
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
  const [dragging, setDragging] = useState(false)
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
  // The rows get one function that never changes, so that only rows that did change are drawn again.
  const latest = useRef({ ids, put })
  useEffect(() => {
    latest.current = { ids, put }
  })
  const move: MoveBy = useCallback((id, by) => {
    latest.current.put(id, latest.current.ids.indexOf(id) + by)
  }, [])

  const drop = ({ active, over }: DragEndEvent) => {
    setDragging(false)
    if (over) put(String(active.id), ids.indexOf(String(over.id)))
  }

  return (
    <DndContext
      sensors={liftBy === 'row' ? rowSensors : gripSensors}
      collisionDetection={closestCenter}
      modifiers={[upAndDown]}
      accessibility={SILENT}
      onDragStart={() => {
        setDragging(true)
        tapFeedback()
      }}
      onDragEnd={drop}
      onDragCancel={() => setDragging(false)}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <Glide by={`${dragging} ${ids}`} held={dragging}>
          <ul aria-label={label} data-dragging={dragging || undefined} className="group/list">
            {shown.map((item, index) => (
              <Item
                key={idOf(item)}
                id={idOf(item)}
                item={item}
                index={index}
                count={ids.length}
                move={move}
                byRow={liftBy === 'row'}
                draw={children as (row: RowOf<unknown>) => ReactNode}
              />
            ))}
          </ul>
        </Glide>
      </SortableContext>
      <p role="status" className="sr-only">
        {said}
      </p>
    </DndContext>
  )
}

type ItemProps = Omit<RowOf<unknown>, 'grip'> & {
  id: string
  byRow: boolean
  draw: (row: RowOf<unknown>) => ReactNode
}

const Item = memo(function Item({ id, byRow, draw, ...row }: ItemProps) {
  const { setNodeRef, setActivatorNodeRef, listeners, transform, transition, isDragging } =
    useSortable({ id, transition: { duration: 200, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' } })
  return (
    <li
      ref={setNodeRef}
      data-glide={id}
      {...(byRow && listeners)}
      style={{
        transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined,
        transition,
      }}
      className={cx(
        'relative border-line not-first:border-t',
        // Rows out of view cost nothing. While one is dragged, all of them need their true height.
        byRow &&
          '-mx-2 select-none px-2 [-webkit-touch-callout:none] [contain-intrinsic-size:auto_4rem] [content-visibility:auto] group-data-dragging/list:[content-visibility:visible]',
        isDragging && 'z-10 rounded-md border-transparent! bg-bg shadow-float',
      )}
    >
      {draw({ ...row, grip: { setActivatorNodeRef, listeners } })}
    </li>
  )
})
