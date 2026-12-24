import { cx, IconButton, iconButtonClass } from '@goalwren/ui/components'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'
import { useEffect, useEffectEvent, useRef } from 'react'
import type { Grip, MoveBy } from './sortable-list'

/** One item of a list that can be put in order. */
type Named = { id: string; title: string }

type GripButtonProps = { item: Named; grip: Grip; move: MoveBy; onOpen: () => void }

/** Drag it, press the arrow keys on it, or tap it for buttons. */
export const GripButton = ({ item, grip, move, onOpen }: GripButtonProps) => (
  <button
    type="button"
    ref={grip.setActivatorNodeRef}
    {...grip.listeners}
    aria-label={`Move ${item.title}`}
    title="Move"
    onClick={onOpen}
    onKeyDown={(event) => {
      const by = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : null
      if (!by) return
      event.preventDefault()
      move(item.id, by)
    }}
    className={cx(iconButtonClass, '-mr-1.5 cursor-grab touch-none! text-muted!')}
  >
    <GripVertical aria-hidden className="size-5" strokeWidth={2} />
  </button>
)

type MoversProps = {
  item: Named
  isFirst: boolean
  isLast: boolean
  move: MoveBy
  onLeave: () => void
}

/** Up and down, for whoever can't drag. They go away once the focus leaves them. */
export function Movers({ item, isFirst, isLast, move, onLeave }: MoversProps) {
  const box = useRef<HTMLDivElement>(null)
  // The grip that had the focus is gone.
  const focusFirst = useEffectEvent(() =>
    box.current?.querySelectorAll('button')[isLast ? 0 : 1]?.focus(),
  )
  useEffect(() => focusFirst(), [])
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it only notices that the focus has left
    <div
      ref={box}
      className="flex"
      onBlur={({ relatedTarget }) => {
        if (!box.current?.contains(relatedTarget)) onLeave()
      }}
    >
      <IconButton
        icon={ArrowUp}
        label={`Move ${item.title} up`}
        disabled={isFirst}
        onClick={() => move(item.id, -1)}
      />
      <IconButton
        icon={ArrowDown}
        label={`Move ${item.title} down`}
        disabled={isLast}
        onClick={() => move(item.id, 1)}
      />
    </div>
  )
}
