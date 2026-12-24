import type { CalendarItem } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import {
  type Day,
  dayToOpen,
  isInCalendar,
  type Span,
  spanName,
  spanOf,
  stepSpan,
  type WeekStart,
} from '@goalwren/domain'
import {
  ErrorState,
  FloatingButton,
  IconButton,
  Loading,
  SegmentedControl,
  Skeleton,
} from '@goalwren/ui/components'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { useKept } from '../kept'
import { Screen } from '../shell/screen'
import { useTaskSheet } from '../tasks/use-task-sheet'
import './calendar.css'
import { DayList } from './day-list'
import { Days } from './days'
import { MoveTasks } from './move-tasks'
import { useMoved } from './moved'
import { useRoom } from './use-room'
import { WeekColumns } from './week-columns'
import { onDay } from './words'

type View = 'month' | 'week'
const VIEWS: { value: View; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
]

export function CalendarPage() {
  const today = useToday()
  const { value: profile, error } = useLive((data) => data.profile.get(), [])
  if (error) return <Broken onRetry={() => location.reload()} />
  if (!today || !profile) {
    return (
      <Screen title="Calendar" waiting>
        <Loading>
          <Skeleton shape="tile" />
        </Loading>
      </Screen>
    )
  }
  return <Calendar today={today} weekStart={profile.weekStart} />
}

const Broken = ({ onRetry }: { onRetry: () => void }) => (
  <Screen title="Calendar">
    <ErrorState title="Your calendar couldn’t open" onRetry={onRetry}>
      Nothing is lost. Everything is still on this device.
    </ErrorState>
  </Screen>
)

function Calendar({ today, weekStart }: { today: Day; weekStart: WeekStart }) {
  const { view = 'month', on = today } = useSearch({ from: '/calendar' })
  const navigate = useNavigate({ from: '/calendar' })
  const hasRoom = useRoom()
  const [tries, setTries] = useState(0)
  const { start, end } = spanOf(on, view, weekStart)
  const span: Span = useMemo(() => ({ unit: view, start, end }), [view, start, end])
  const { value, error } = useLive(
    (data) => data.calendar.overview({ start, end }),
    [start, end, tries],
  )
  const glances = useKept(value)
  // The month is read before the day, so that a slow phone shows it as soon as it can.
  const listed = useKept(value && on)
  const { openTask, addTask, sheet } = useTasks(today)

  /** Choosing and stepping change this screen and don't add to the way back. */
  const show = useCallback(
    (next: { view: View; on: Day }) =>
      void navigate({
        search: {
          ...(next.view === 'week' && { view: next.view }),
          ...(next.on !== today && { on: next.on }),
        },
        replace: true,
      }),
    [navigate, today],
  )
  const choose = useCallback(
    (day: Day) => isInCalendar(day) && show({ view, on: day }),
    [show, view],
  )
  const canStep = (by: 1 | -1) => {
    const next = stepSpan(span, by, weekStart)
    return isInCalendar(next.start) && isInCalendar(next.end)
  }
  const step = (by: 1 | -1) => {
    if (canStep(by)) show({ view, on: dayToOpen(stepSpan(span, by, weekStart), today) })
  }

  if (error) return <Broken onRetry={() => setTries(tries + 1)} />
  const columns = hasRoom && view === 'week'
  return (
    <>
      <Screen
        title="Calendar"
        action={
          on !== today && (
            <button
              type="button"
              onClick={() => show({ view, on: today })}
              className="pressable min-h-11 animate-fade-in rounded-md bg-surface px-pad-md font-bold"
            >
              Today
            </button>
          )
        }
        line={
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3">
            <div className="w-full max-w-md desk:w-60">
              <SegmentedControl
                label="View"
                hideLabel
                options={VIEWS}
                value={view}
                onChange={(next) => show({ view: next, on })}
              />
            </div>
            <div className="@container -mx-2.5 w-[calc(100%+1.25rem)] max-w-[29.25rem] desk:w-64">
              <div className="flex @max-[15rem]:flex-wrap items-center justify-between gap-1">
                <IconButton
                  icon={ChevronLeft}
                  label={`${view === 'week' ? 'Week' : 'Month'} before`}
                  disabled={!canStep(-1)}
                  onClick={() => step(-1)}
                />
                {/* With large text the name has a line of its own, above the arrows. */}
                <p
                  role="status"
                  className="@max-[15rem]:-order-1 @max-[15rem]:w-full text-center font-bold"
                >
                  {spanName(span, today)}
                </p>
                <IconButton
                  icon={ChevronRight}
                  label={`Next ${view}`}
                  disabled={!canStep(1)}
                  onClick={() => step(1)}
                />
              </div>
            </div>
          </div>
        }
      >
        <MoveTasks today={today} span={span} weekStart={weekStart}>
          {columns ? (
            <WeekColumns
              span={span}
              today={today}
              glances={glances}
              onOpen={openTask}
              onAdd={addTask}
            />
          ) : (
            <Beside
              hasRoom={hasRoom}
              calendar={
                <Days
                  span={span}
                  weekStart={weekStart}
                  today={today}
                  chosen={on}
                  glances={glances}
                  onChoose={choose}
                  onStep={step}
                />
              }
            >
              {listed && <DayList day={listed} today={today} onOpen={openTask} onAdd={addTask} />}
            </Beside>
          )}
        </MoveTasks>
      </Screen>
      {!columns && (
        <FloatingButton
          icon={Plus}
          label={`Add a task ${onDay(on, today)}`}
          onClick={() => addTask(on)}
        />
      )}
      {sheet}
    </>
  )
}

/** The days above the chosen one, or beside it where there is room. They then stay in view while the list scrolls. */
function Beside({
  hasRoom,
  calendar,
  children,
}: {
  hasRoom: boolean
  calendar: ReactNode
  children: ReactNode
}) {
  return (
    <div className={hasRoom ? 'grid grid-cols-2 items-start gap-10' : 'flex flex-col gap-6'}>
      {/* Without a box of its own, the days can stay in view beside all of the list. */}
      <div className={hasRoom ? 'sticky top-10' : 'contents'}>{calendar}</div>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

type Task = Extract<CalendarItem, { kind: 'task' }>['task']

/** The task sheet. A date that was changed in it is told like a drag, with a way back. */
function useTasks(today: Day) {
  const data = useData()
  const tellMoved = useMoved(today)
  const opened = useRef<Task>(undefined)
  const onClosed = useCallback(
    async (id: string) => {
      const before = opened.current
      const now = await data.tasks.get(id)
      if (now && before?.id === id && now.task.dueDate !== before.dueDate) {
        tellMoved(before, now.task.dueDate)
      }
    },
    [data, tellMoved],
  )
  const { open, addOn, sheet } = useTaskSheet({ onClosed })
  const openTask = useCallback(
    (task: Task) => {
      opened.current = task
      open(task.id)
    },
    [open],
  )
  return { openTask, addTask: addOn, sheet }
}
