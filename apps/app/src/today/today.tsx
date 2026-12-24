import type { DayPlan, HabitOnDay } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import {
  addAmount,
  addDays,
  amountWords,
  countDone,
  type Day,
  daysBetween,
  dayWords,
  LATE_DAYS,
} from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import {
  Button,
  cx,
  EmptyState,
  ErrorState,
  IconButton,
  iconButtonClass,
  Loading,
  RowList,
  Skeleton,
  TileGrid,
} from '@goalwren/ui/components'
import { Link, useNavigate } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, LayoutGrid, Plus, Rows3, Settings } from 'lucide-react'
import { type ReactNode, useCallback, useState } from 'react'
import { AddButton, FloatingAdd, useAddHabit } from '../habits/add-habit'
import { AmountSheet, type AmountToSet } from '../habits/amount-sheet'
import { useKept } from '../kept'
import { Screen } from '../shell/screen'
import { HabitItem } from './habit-item'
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
  const back = asked ? daysBetween(asked, today) : 0
  const day = asked && back > 0 && back <= LATE_DAYS ? asked : today
  return <DayScreen day={day} today={today} onDay={onDay} />
}

function DayScreen({ day, today, onDay }: { day: Day; today: Day; onDay: TodayProps['onDay'] }) {
  const [tries, setTries] = useState(0)
  const { value, error } = useLive((data) => data.day(day), [day, tries])
  const plan = useKept(value)
  if (error) {
    return (
      <Screen title="Today">
        <ErrorState title="Your habits couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. They are still on this device.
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
  const { add, sheet } = useAddHabit()
  const { held, setHeld, setView } = useChoices()
  const [said, setSaid] = useState('')
  const [typing, setTyping] = useState<{ item: AmountToSet; open: boolean; key: number }>()

  const { day, anyHabits } = plan
  // Paused habits rest on the Habits screen.
  const habits = items.filter(({ state }) => state !== 'paused')
  const view = useView(habits.length)
  const { done, total } = countDone(habits)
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

  const List = view === 'rows' ? RowList : TileGrid
  return (
    <>
      <Screen
        title={titleOf(day, today, allDone)}
        action={
          <div className="flex items-center gap-2">
            {anyHabits && <AddButton onClick={add} />}
            <Link
              to="/settings"
              aria-label="Settings"
              className={cx(iconButtonClass, '-mr-2.5 desk:hidden')}
            >
              <Settings aria-hidden className="size-6" strokeWidth={2} />
            </Link>
          </div>
        }
        line={
          <DayLine
            day={day}
            today={today}
            onDay={onDay}
            view={view}
            onView={habits.length > 0 ? setView : undefined}
            canGoBack={anyHabits}
          >
            {total > 0 && `${done} of ${total} done`}
          </DayLine>
        }
      >
        {habits.length > 0 ? (
          <div className="pb-20 desk:pb-0">
            <List label={titleOf(day, today, false)}>
              {habits.map((item) => (
                <HabitItem
                  key={item.habit.id}
                  item={item}
                  view={view}
                  onTap={press}
                  onHold={hold}
                />
              ))}
            </List>
            {!held && (
              <p className="pt-4 text-label text-muted [@media(hover:hover)]:hidden">
                Hold a habit to open it.
              </p>
            )}
          </div>
        ) : anyHabits ? (
          <EmptyState>
            {day === today ? 'Nothing planned today.' : 'Nothing was planned this day.'}
          </EmptyState>
        ) : (
          <EmptyState
            action={
              <Button icon={Plus} onClick={add}>
                Add a habit
              </Button>
            }
          >
            Start with one small habit.
          </EmptyState>
        )}
      </Screen>
      <p role="status" className="sr-only">
        {said}
      </p>
      {anyHabits && <FloatingAdd onClick={add} />}
      {sheet}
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
        <span className="whitespace-nowrap">
          {dayWords(day, { weekday: 'short', day: 'numeric', month: 'short' })}
        </span>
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
