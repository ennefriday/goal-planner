import { cx, IconButton, iconButtonClass } from '@goalwren/ui/components'
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from 'lucide-react'
import { type KeyboardEvent, useEffect, useEffectEvent, useRef, useState } from 'react'
import { afterPress } from '../after-press'
import { type Grip, type MoveBy, SortableList } from './sortable-list'
import { TickBox } from './tick-box'
import { useTyping } from './typing'

export interface ChecklistItem {
  id: string
  title: string
  done: boolean
}

const idOf = ({ id }: ChecklistItem) => id
const nameOf = ({ title }: ChecklistItem) => title

type ChecklistProps = {
  items: ChecklistItem[]
  /** What is typed in the line for a new item, and not added yet. */
  typed: string
  onTyped: (typed: string) => void
  onAdd: (title: string) => void
  onChange: (id: string, change: { title?: string; done?: boolean }) => void
  onRemove: (item: ChecklistItem) => void
  onMove: (id: string, ids: string[]) => Promise<void>
}

/** Small steps of a task: ticked, renamed and put in order in place, and added one after another. */
export function Checklist(props: ChecklistProps) {
  const { items, typed, onTyped, onAdd, onChange, onRemove, onMove } = props
  const field = useRef<HTMLInputElement>(null)
  /** The item that shows buttons for up and down. */
  const [moving, setMoving] = useState<string | null>(null)

  const add = () => {
    if (!typed.trim()) return
    onTyped('')
    onAdd(typed)
  }
  const leave = useEffectEvent(add)
  useEffect(() => () => leave(), [])

  // The line for the next item stays in view above the keyboard.
  const count = items.length
  useEffect(() => {
    if (count > 0 && document.activeElement === field.current) {
      field.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [count])

  return (
    <div>
      <SortableList
        label="Checklist"
        items={items}
        idOf={idOf}
        nameOf={nameOf}
        onMove={onMove}
        liftBy="grip"
      >
        {({ item, index, count: total, move, grip }) => (
          <div className="flex items-start">
            <div className="-ml-2">
              <TickBox
                label={item.title}
                checked={item.done}
                onChange={(done) => onChange(item.id, { done })}
              />
            </div>
            <ItemName
              item={item}
              onRename={(title) => onChange(item.id, { title })}
              onRemove={() => {
                onRemove(item)
                field.current?.focus()
              }}
              onEnter={() => field.current?.focus()}
            />
            <div className="-mr-3 flex shrink-0">
              {moving === item.id ? (
                <Movers
                  item={item}
                  isFirst={index === 0}
                  isLast={index === total - 1}
                  move={move}
                  onLeave={() => setMoving(null)}
                />
              ) : (
                <>
                  {total > 1 && (
                    <GripButton
                      item={item}
                      grip={grip}
                      move={move}
                      onOpen={() => setMoving(item.id)}
                    />
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${item.title}`}
                    title="Remove"
                    onClick={() => onRemove(item)}
                    className={cx(iconButtonClass, 'text-muted!')}
                  >
                    <X aria-hidden className="size-5" strokeWidth={2} />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </SortableList>
      <div className="flex items-center">
        <span aria-hidden className="-ml-2 grid size-11 shrink-0 place-items-center text-muted">
          <Plus className="size-5" strokeWidth={2.2} />
        </span>
        <input
          ref={field}
          aria-label="Add a checklist item"
          placeholder="Add an item"
          autoComplete="off"
          enterKeyHint="enter"
          maxLength={500}
          value={typed}
          onChange={(event) => onTyped(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            // The form around it must not be sent.
            event.preventDefault()
            add()
          }}
          onBlur={() => afterPress(() => leave())}
          className="min-h-11 min-w-0 flex-1 rounded-sm bg-transparent px-1 caret-ink placeholder:text-muted placeholder:opacity-100"
        />
      </div>
    </div>
  )
}

type ItemNameProps = {
  item: ChecklistItem
  onRename: (title: string) => void
  onRemove: () => void
  onEnter: () => void
}

function ItemName({ item, onRename, onRemove, onEnter }: ItemNameProps) {
  const { text, onChange, saveNow, reset } = useTyping(item.title, (title) => {
    if (title.trim()) onRename(title)
  })
  const press = (event: KeyboardEvent) => {
    if (event.key === 'Backspace' && text === '') {
      event.preventDefault()
      reset()
      onRemove()
    }
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      onEnter()
    }
  }
  return (
    <textarea
      aria-label={`Rename ${item.title}`}
      rows={1}
      maxLength={500}
      value={text}
      onChange={(event) => onChange(event.target.value.replaceAll('\n', ' '))}
      onKeyDown={press}
      onBlur={() => (text.trim() ? saveNow() : reset())}
      data-done={item.done || undefined}
      className="field-sizing-content min-h-11 min-w-0 flex-1 resize-none rounded-sm bg-transparent px-1 py-2.5 caret-ink data-done:text-muted"
    />
  )
}

type GripButtonProps = { item: ChecklistItem; grip: Grip; move: MoveBy; onOpen: () => void }

/** Drag it, press the arrow keys on it, or tap it for buttons. */
const GripButton = ({ item, grip, move, onOpen }: GripButtonProps) => (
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
  item: ChecklistItem
  isFirst: boolean
  isLast: boolean
  move: MoveBy
  onLeave: () => void
}

function Movers({ item, isFirst, isLast, move, onLeave }: MoversProps) {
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
