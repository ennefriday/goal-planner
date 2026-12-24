import {
  DndContext,
  DragOverlay,
  type Modifier,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDndContext,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type { TaskSummary } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import {
  type Day,
  dateWords,
  dayByKey,
  longDate,
  type Span,
  type WeekStart,
} from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import { IconButton } from '@goalwren/ui/components'
import { CalendarArrowDown } from 'lucide-react'
import {
  createContext,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react'
import { showProblem } from '../problem'
import { remember, remembered } from '../remember'
import { inside } from '../tasks/words'
import { useMoved } from './moved'

type Task = TaskSummary['task']
/** The task on its way to another day. `byKey` is the day chosen with the keyboard so far. */
type Moving = { task: Task; byKey?: Day }

type MoveContext = {
  /** Has the user found out that a task can be dragged? Then the hint goes away for good. */
  isKnown: boolean
  moving: Moving | null
  today: Day
  /** Starts or stops moving with the keyboard. */
  pick: (task: Task | null) => void
  press: (event: KeyboardEvent) => void
  /** Puts the task that is moving on a day. */
  put: (day: Day) => void
}
const Context = createContext<MoveContext | null>(null)
function useMoving(): MoveContext {
  const found = useContext(Context)
  if (!found) throw new Error('This needs MoveTasks above it')
  return found
}

/** Room for the label that follows the finger, on both sides and above it. */
const [HALF, ABOVE] = [104, 84]

/** The label sits right above the finger, so that the day under it stays in sight. */
const aboveFinger: Modifier = ({ activatorEvent, activeNodeRect, transform }) => {
  if (!activatorEvent || !activeNodeRect) return transform
  const { clientX, clientY } =
    'touches' in activatorEvent
      ? ((activatorEvent as TouchEvent).touches[0] as Touch)
      : (activatorEvent as MouseEvent)
  const x = Math.min(innerWidth - HALF, Math.max(HALF, clientX + transform.x))
  const y = Math.max(ABOVE, clientY + transform.y)
  return { ...transform, x: x - activeNodeRect.left, y: y - activeNodeRect.top }
}

// The library reads out ids. We say the name and the day ourselves.
const silent = () => undefined
const SILENT = {
  announcements: {
    onDragStart: silent,
    onDragOver: silent,
    onDragEnd: silent,
    onDragCancel: silent,
  },
}

const MOVED_KEY = 'goalwren.calendar.moved'

/** Lifting a task and letting go of it again moves nothing, whatever lies under the finger. */
const FROM_HERE = 24

type MoveTasksProps = { today: Day; span: Span; weekStart: WeekStart; children: ReactNode }

/**
 * Lets tasks be moved to another day on screen: by dragging, with a finger after a short hold so that scrolling still
 * works, or with the keyboard. Only to today and later, because a task put on a day that has passed would be overdue.
 */
export function MoveTasks({ today, span, weekStart, children }: MoveTasksProps) {
  const data = useData()
  const tellMoved = useMoved(today)
  const [moving, setMoving] = useState<Moving | null>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
  )

  const isOnItsWay = useRef(false)
  const [isKnown, setKnown] = useState(() => remembered(MOVED_KEY) !== null)

  const task = moving?.task
  const put = useCallback(
    async (day: Day) => {
      setMoving(null)
      if (!task || task.dueDate === day || day < today) return
      try {
        await data.tasks.update(task.id, { dueDate: day })
        tapFeedback()
        tellMoved(task, day)
        remember(MOVED_KEY, 'yes')
        setKnown(true)
      } catch (error) {
        showProblem(error)
      }
    },
    [data, task, today, tellMoved],
  )

  const byKey = moving?.byKey
  const { start, end } = span
  const press = useCallback(
    (event: KeyboardEvent) => {
      if (!byKey) return
      const to = dayByKey(event.key, byKey, weekStart)
      if (event.key === 'Escape') setMoving(null)
      else if (!to) return
      else if (task && to >= today && to >= start && to <= end) setMoving({ task, byKey: to })
      event.preventDefault()
    },
    [byKey, task, today, start, end, weekStart],
  )
  const pick = useCallback(
    (next: Task | null) => {
      if (!next) return setMoving(null)
      // From its own day, or the nearest one on screen that can take it.
      const days = [next.dueDate ?? today, today, start].toSorted()
      const from = [days[2] ?? today, end].toSorted()[0]
      setMoving({ task: next, byKey: from })
    },
    [today, start, end],
  )

  const context = useMemo(
    () => ({ isKnown, moving, today, pick, press, put: (day: Day) => void put(day) }),
    [isKnown, moving, today, pick, press, put],
  )
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={(found) => (isOnItsWay.current ? pointerWithin(found) : [])}
      accessibility={SILENT}
      // The days stay in view by themselves, and would run away from under the finger.
      autoScroll={false}
      onDragStart={({ active }) => {
        tapFeedback()
        isOnItsWay.current = false
        setMoving({ task: active.data.current as Task })
      }}
      onDragMove={({ delta }) => {
        if (Math.hypot(delta.x, delta.y) > FROM_HERE) isOnItsWay.current = true
      }}
      onDragEnd={({ over }) => (over ? void put(String(over.id)) : setMoving(null))}
      onDragCancel={() => setMoving(null)}
    >
      <Context value={context}>{children}</Context>
      <DragOverlay
        dropAnimation={null}
        modifiers={[aboveFinger]}
        zIndex={20}
        style={{ width: 0, height: 0 }}
      >
        {task && !byKey && <Label task={task} today={today} />}
      </DragOverlay>
      <p role="status" className={byKey ? KEYS_NOTE : 'sr-only'}>
        {task && byKey && (
          <>
            <span className="font-bold">{longDate(byKey, today)}</span>
            {' · '}
            Enter moves “{task.title}” here, Escape stops
          </>
        )}
      </p>
    </DndContext>
  )
}

const KEYS_NOTE =
  'fixed inset-x-4 bottom-[calc(var(--toast-bottom)+env(safe-area-inset-bottom))] z-20 mx-auto line-clamp-3 w-fit max-w-md rounded-md bg-primary px-pad-md py-3 text-on-primary shadow-float'

/** What is being dragged, and where it would land. */
function Label({ task, today }: { task: Task; today: Day }) {
  const { over } = useDndContext()
  return (
    <div className="w-max max-w-48 -translate-x-1/2 -translate-y-[calc(100%+1.25rem)]">
      <div className="calendar-lift rounded-md bg-primary px-3 py-2 text-center text-on-primary shadow-float">
        <span className="line-clamp-1 break-all font-bold text-label">{task.title}</span>
        <span className="block text-label">
          {over ? `To ${inside(dateWords(String(over.id), today))}` : 'Drop it on a day'}
        </span>
      </div>
    </div>
  )
}

/** Makes an element the place of a day. `look` says how it stands out while a task is moving. */
export function useDayTarget(day: Day) {
  const { moving, today } = useMoving()
  const { setNodeRef, isOver } = useDroppable({ id: day, disabled: day < today })
  const isTarget = moving !== null && (isOver || moving.byKey === day)
  const look = !moving ? undefined : isTarget ? 'target' : day < today ? 'closed' : 'open'
  return { setNodeRef, look }
}

export const useIsMoving = () => useMoving().moving !== null

/** While a task is being moved with the keyboard, a day that is clicked takes it. */
export function useChooseOrPut(onChoose: (day: Day) => void) {
  const { moving, put } = useMoving()
  return moving?.byKey ? put : onChoose
}

/** Lets a task be dragged by its whole line. A finished one stays where it is. */
export function useTaskGrip(task: Task) {
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: task.id,
    data: task,
    disabled: task.status !== 'todo',
  })
  return { setNodeRef, listeners, isDragging }
}

/** For fingers, until a task was moved once. */
export function MoveHint() {
  if (useMoving().isKnown) return null
  return (
    <p data-glide="hint" className="pt-4 text-label text-muted [@media(hover:hover)]:hidden">
      Hold a task to move it to another day.
    </p>
  )
}

/** Moves a task with the keyboard: pick it up, choose the day with the arrows, put it down. Not for fingers. */
export function MoveButton({ task }: { task: Task }) {
  const { moving, pick, press, put } = useMoving()
  const byKey = moving?.task.id === task.id ? moving.byKey : undefined
  if (task.status !== 'todo') return null
  return (
    <span className="[@media(hover:none)]:hidden">
      <IconButton
        icon={CalendarArrowDown}
        label={`Move ${task.title}`}
        aria-pressed={byKey !== undefined}
        onKeyDown={press}
        onClick={() => (byKey ? put(byKey) : pick(task))}
        onBlur={({ relatedTarget }) => {
          // A click on a day takes the focus along, and is the answer.
          if (byKey && !relatedTarget?.closest('[data-day]')) pick(null)
        }}
      />
    </span>
  )
}
