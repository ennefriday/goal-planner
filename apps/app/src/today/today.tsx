import type { DayPlan, HabitOnDay, RoutineOnDay } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import {
  addAmount,
  addDays,
  amountWords,
  countDone,
  type Day,
  daysBetween,
  dayWords,
  inTimeOrder,
  LATE_DAYS,
  recentDay,
} from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import {
  Button,
  EmptyState,
  ErrorState,
  FloatingButton,
  Glide,
  IconButton,
  Loading,
  Roll,
  RowList,
  Skeleton,
  TileGrid,
} from '@goalwren/ui/components'
import { Link, useNavigate } from '@tanstack/react-router'
import { CalendarDays, ChevronLeft, ChevronRight, LayoutGrid, Plus, Rows3 } from 'lucide-react'
import { type ReactNode, useCallback, useState } from 'react'
import { CheckIn } from '../check-in/check-in'
import { CrashQuestionOnToday, useQuestionOnToday } from '../crashes/on-today'
import { AmountSheet, type AmountToSet } from '../habits/amount-sheet'
import { useKept } from '../kept'
import { NewsBell } from '../news/bell'
import { NextHint } from '../onboarding/next-hint'
import { ReviewOnToday } from '../review/card'
import { Screen } from '../shell/screen'
import { lately, useLatelyRound } from '../tasks/lately'
import { useTaskTicks } from '../tasks/ticks'
import { useTaskSheet } from '../tasks/use-task-sheet'
import { NewVersionOnToday } from '../updates/on-today'
import { useAdd } from './add'
import { DayTasks } from './day-tasks'
import { HabitItem } from './habit-item'
import { RoutineItem } from './routine-item'
import { useTicks } from './ticks'
import { useChoices, useView } from './view'

type TodayProps = {
  /** The day in the address. Anything but one of the two days before means today. */
  asked: Day | undefined
  onDay: (day: Day | undefined) => void
}

export function Today({ asked, onDay }: TodayProps) {
  const today = useToday()
  if (!today) return <Opening />
  return <DayScreen day={recentDay(asked, today)} today={today} onDay={onDay} />
}

function DayScreen({ day, today, onDay }: { day: Day; today: Day; onDay: TodayProps['onDay'] }) {
  const [tries, setTries] = useState(0)
  const round = useLatelyRound()
  const { value, error } = useLive((data) => data.day(day, lately), [day, round, tries])
  const plan = useKept(value)
  if (error) {
    return (
      <Screen title="Today">
        <ErrorState title="Your day couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. Everything is still on this device.
        </ErrorState>
      </Screen>
    )
  }
  if (!plan) return <Opening />
  // A new key drops taps that belong to another day.
  return <Plan key={plan.day} plan={plan} today={today} onDay={onDay} />
}

const Opening = () => (
  <Screen title="Today" waiting>
    <Loading>
      <div className="tile-grid">
        {['a', 'b', 'c', 'd'].map((key) => (
          <Skeleton key={key} shape="tile" />
        ))}
      </div>
    </Loading>
  </Screen>
)

function titleOf(day: Day, today: Day, allDone: boolean): string {
  if (day === today) return allDone ? 'All done today' : 'Today'
  return day === addDays(today, -1) ? 'Yesterday' : dayWords(day, { weekday: 'long' })
}

type PlanProps = { plan: DayPlan; today: Day; onDay: TodayProps['onDay'] }

function Plan({ plan, today, onDay }: PlanProps) {
  const navigate = useNavigate()
  const { items, tap } = useTicks(plan)
  const { isDone, setDone } = useTaskTicks(plan.tasks, plan.day === today ? undefined : plan.day)
  const { open: openTask, add: addTask, sheet: taskSheet } = useTaskSheet()
  const { add, addHabit, sheets: addSheets } = useAdd(addTask)
  const hasQuestion = useQuestionOnToday(plan)
  const { held, setHeld, setView } = useChoices()
  const [said, setSaid] = useState('')
  const [writing, setWriting] = useState(false)
  const [typing, setTyping] = useState<{ item: AmountToSet; open: boolean; key: number }>()

  const { day, anything, routines } = plan
  // Paused habits rest on the Habits screen.
  const habits = items.filter(({ state }) => state !== 'paused')
  const rows = inTimeOrder<RoutineOnDay | HabitOnDay>([...routines, ...habits], (item) =>
    'routine' in item ? item.routine.time : (item.times[0]?.time ?? null),
  )
  const view = useView(rows.length)
  const tasks = plan.tasks.map((item) => ({
    ...item,
    state: isDone(item.task) ? ('done' as const) : ('open' as const),
  }))
  const ids = [
    ...rows.map((item) => ('routine' in item ? item.routine.id : item.habit.id)),
    ...tasks.map(({ task }) => task.id),
  ].join()
  const { done, total } = countDone(habits, tasks, routines)
  const allDone = total > 0 && done === total

  const press = useCallback(
    (item: HabitOnDay) => {
      void tap(item)
      if (item.targetAmount === null) return
      // A counting button doesn't change its state, so a screen reader needs to be told.
      const total = addAmount(item.amount ?? 0, item.habit.step ?? 1)
      const amount = amountWords(total, item.targetAmount, item.habit.unit)
      setSaid(`${item.habit.name}, ${amount}`)
    },
    [tap],
  )

  const hold = useCallback(
    (item: HabitOnDay) => {
      tapFeedback()
      setHeld()
      if (item.habit.kind === 'amount') {
        setTyping((last) => ({ item: { ...item, day }, open: true, key: (last?.key ?? 0) + 1 }))
      } else {
        void navigate({ to: '/habits/$id', params: { id: item.habit.id } })
      }
    },
    [day, navigate, setHeld],
  )

  const run = useCallback(
    (id: string) => {
      const search = day === today ? {} : { day }
      void navigate({ to: '/routines/$id', params: { id }, search })
    },
    [day, today, navigate],
  )

  const holdTask = useCallback(
    (id: string) => {
      tapFeedback()
      setHeld()
      openTask(id)
    },
    [openTask, setHeld],
  )

  const List = view === 'rows' ? RowList : TileGrid
  return (
    <>
      <Screen
        title={titleOf(day, today, allDone)}
        action={
          <span className="-mr-2.5 ml-auto flex shrink-0 items-center gap-2 desk:mr-0">
            {day === today && <NewsBell today={today} />}
            {anything && (
              <span className="hidden desk:block">
                <Button icon={Plus} onClick={add}>
                  Add
                </Button>
              </span>
            )}
          </span>
        }
        line={
          <DayLine
            day={day}
            today={today}
            onDay={onDay}
            view={view}
            onView={rows.length > 0 ? setView : undefined}
            canGoBack={anything}
          >
            {total > 0 && <Roll>{`${done} of ${total} done`}</Roll>}
          </DayLine>
        }
      >
        <div data-glide-scope className="relative">
          {/* An empty app has one thing to do first, so it asks for nothing else. */}
          {day === today && (anything || plan.checkIn) && (
            <CheckIn plan={plan} onWriting={setWriting} />
          )}
          {day === today && anything && <CrashQuestionOnToday shown={hasQuestion && !writing} />}
          {day === today && <ReviewOnToday plan={plan} busy={writing || hasQuestion} />}
          {day === today && anything && <NewVersionOnToday plan={plan} busy={hasQuestion} />}
          <Glide by={ids}>
            {total > 0 ? (
              <div className="flex flex-col gap-8 pb-20 desk:pb-0">
                {rows.length > 0 && (
                  <List label={titleOf(day, today, false)}>
                    {rows.map((item) =>
                      'routine' in item ? (
                        <RoutineItem key={item.routine.id} item={item} view={view} onOpen={run} />
                      ) : (
                        <HabitItem
                          key={item.habit.id}
                          item={item}
                          view={view}
                          onTap={press}
                          onHold={hold}
                        />
                      ),
                    )}
                  </List>
                )}
                {tasks.length > 0 && (
                  <DayTasks
                    tasks={tasks}
                    day={day}
                    today={today}
                    onTick={setDone}
                    onHold={holdTask}
                  />
                )}
                {!held && habits.length + tasks.length > 0 && (
                  <p
                    data-glide="hint"
                    className="-mt-4 text-label text-muted [@media(hover:hover)]:hidden"
                  >
                    Hold {habits.length > 0 ? 'a habit' : 'a task'} to open it.
                  </p>
                )}
                {day === today && <NextHint plan={plan} onHabit={addHabit} />}
              </div>
            ) : anything ? (
              <div className="flex flex-col gap-8 pb-20 desk:pb-0">
                <EmptyState>
                  {day === today ? 'Nothing planned today.' : 'Nothing was planned this day.'}
                </EmptyState>
                {day === today && <NextHint plan={plan} onHabit={addHabit} />}
              </div>
            ) : (
              <EmptyState
                action={
                  <div className="flex flex-wrap gap-2">
                    <Button icon={Plus} onClick={addHabit}>
                      Add a habit
                    </Button>
                    <Button variant="quiet" icon={Plus} onClick={addTask}>
                      Add a task
                    </Button>
                  </div>
                }
              >
                Start with one small habit.
              </EmptyState>
            )}
          </Glide>
        </div>
      </Screen>
      <p role="status" className="sr-only">
        {said}
      </p>
      {anything && !writing && <FloatingButton icon={Plus} label="Add" onClick={add} />}
      {addSheets}
      {taskSheet}
      {typing && (
        <AmountSheet
          key={typing.key}
          item={typing.item}
          open={typing.open}
          onClose={() => setTyping({ ...typing, open: false })}
          link
        />
      )}
    </>
  )
}

type DayLineProps = {
  day: Day
  today: Day
  onDay: TodayProps['onDay']
  canGoBack: boolean
  view: 'tiles' | 'rows'
  onView?: (view: 'tiles' | 'rows') => void
  children: ReactNode
}

/** The date and the count, with arrows to the two days before and the choice of tiles or rows. */
function DayLine({ day, today, onDay, canGoBack, view, onView, children }: DayLineProps) {
  const other = view === 'tiles' ? 'rows' : 'tiles'
  const next = addDays(day, 1)
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-2">
      <p className="min-w-0 flex-1 basis-32 text-muted">
        <Link
          to="/calendar"
          search={day === today ? {} : { on: day }}
          // The icon stands apart, or the words after the link would line up with its foot.
          className="pressable -mx-2 relative inline-block whitespace-nowrap rounded-md py-2.5 pr-2 pl-9"
        >
          <CalendarDays
            role="img"
            aria-label="Calendar"
            className="absolute top-1/2 left-2 size-5 -translate-y-1/2"
            strokeWidth={2}
          />
          {dayWords(day, { weekday: 'short', day: 'numeric', month: 'short' })}
        </Link>
        {children && (
          <>
            {' · '}
            <span className="whitespace-nowrap font-semibold text-ink">{children}</span>
          </>
        )}
      </p>
      <div className="-mr-2.5 ml-auto flex shrink-0">
        {canGoBack && (
          <>
            <IconButton
              icon={ChevronLeft}
              label="Day before"
              disabled={daysBetween(day, today) >= LATE_DAYS}
              onClick={() => onDay(addDays(day, -1))}
            />
            <IconButton
              icon={ChevronRight}
              label="Next day"
              disabled={day === today}
              onClick={() => onDay(next === today ? undefined : next)}
            />
          </>
        )}
        {onView && (
          <IconButton
            icon={other === 'rows' ? Rows3 : LayoutGrid}
            label={`Show as ${other}`}
            onClick={() => onView(other)}
          />
        )}
      </div>
    </div>
  )
}
