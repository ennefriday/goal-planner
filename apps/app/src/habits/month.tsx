import type { HabitDetails } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import {
  addDays,
  amountWords,
  type Day,
  type DayMark,
  daysBetween,
  dayWords,
  LATE_DAYS,
  marksOf,
  monthOf,
  type WeekStart,
  weekdayName,
  weekdaysFrom,
  weekOf,
} from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import { cx, IconButton } from '@goalwren/ui/components'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { showProblem } from '../problem'
import { AmountSheet, type AmountToSet } from './amount-sheet'
import { MARK_WORDS, MarkIcon, SQUARE } from './squares'

type MonthProps = { details: HabitDetails; today: Day; weekStart: WeekStart }

/** One month of days. Today and the two days before can still be changed. */
export function Month({ details, today, weekStart }: MonthProps) {
  const data = useData()
  const { habit, history, logs, targetAmount } = details
  const [shown, setShown] = useState<Day>()
  const [typing, setTyping] = useState<{ item: AmountToSet; open: boolean; key: number }>()

  const lastMonth = monthOf(today).start
  const { start, end } = monthOf(shown ?? today)
  const days = marksOf(history, start, end, today)
  const blanks = daysBetween(weekOf(start, weekStart).start, start)

  const canChange = ({ day, mark }: DayMark) =>
    !habit.archivedAt &&
    mark !== 'none' &&
    mark !== 'paused' &&
    daysBetween(day, today) <= LATE_DAYS

  const change = ({ day, mark }: DayMark) => {
    if (habit.kind === 'amount') {
      const amount = logs.find((log) => log.day === day)?.amount ?? null
      const item = { habit, day, amount, targetAmount }
      return setTyping({ item, open: true, key: (typing?.key ?? 0) + 1 })
    }
    if (mark !== 'done') tapFeedback()
    const { tick, untick } = data.habits
    ;(mark === 'done' ? untick(habit.id, day) : tick(habit.id, day)).catch(showProblem)
  }

  return (
    <section aria-labelledby="month">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 pb-2">
        <h2 id="month" aria-live="polite" className="font-bold text-title">
          {dayWords(start, { month: 'long', year: 'numeric' })}
        </h2>
        <div className="-mr-2.5 flex">
          <IconButton
            icon={ChevronLeft}
            label="Month before"
            disabled={start <= history.firstDay}
            onClick={() => setShown(addDays(start, -1))}
          />
          <IconButton
            icon={ChevronRight}
            label="Next month"
            disabled={start >= lastMonth}
            onClick={() => setShown(addDays(end, 1))}
          />
        </div>
      </div>
      <div
        aria-hidden
        className="grid grid-cols-7 pb-1 text-center font-semibold text-label text-muted"
      >
        {weekdaysFrom(weekStart).map((day) => (
          <span key={day}>{weekdayName(day, 'narrow')}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7">
        {days.map((item, index) => (
          <li
            key={item.day}
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
            className="min-w-0"
          >
            <DaySquare
              item={item}
              isToday={item.day === today}
              amount={
                habit.kind === 'amount'
                  ? amountWords(
                      logs.find((log) => log.day === item.day)?.amount ?? 0,
                      targetAmount ?? 0,
                      habit.unit,
                    )
                  : undefined
              }
              onChange={canChange(item) ? () => change(item) : undefined}
            />
          </li>
        ))}
      </ol>
      {days.some(canChange) && (
        <p className="pt-3 text-label text-muted">Tap an outlined day to change it.</p>
      )}
      {typing && (
        <AmountSheet
          key={typing.key}
          item={typing.item}
          open={typing.open}
          onClose={() => setTyping({ ...typing, open: false })}
        />
      )}
    </section>
  )
}

type DaySquareProps = {
  item: DayMark
  isToday: boolean
  /** The day's amount, for habits that count. */
  amount: string | undefined
  /** Only for days that can still be changed. */
  onChange: (() => void) | undefined
}

function DaySquare({ item: { day, mark }, isToday, amount, onChange }: DaySquareProps) {
  const date = dayWords(day, { weekday: 'long', day: 'numeric', month: 'long' })
  const look = cx(
    'grid min-h-11 w-full content-center justify-items-center rounded-md font-semibold text-label',
    SQUARE[mark],
    SQUARE[mark] === '' && 'text-muted',
    isToday && 'font-extrabold text-ink',
    mark === 'done' && 'text-on-area!',
    onChange && 'inset-ring-2 inset-ring-control',
  )
  const inside = (
    <>
      <span aria-hidden>{Number(day.slice(8))}</span>
      <MarkIcon mark={mark} />
    </>
  )
  return (
    <div className="p-0.5">
      {onChange ? (
        <button
          type="button"
          aria-pressed={amount === undefined ? mark === 'done' : undefined}
          aria-label={amount === undefined ? date : `${date}, ${amount}`}
          onClick={onChange}
          className={cx('pressable', look)}
        >
          {inside}
        </button>
      ) : (
        <span className={look}>
          <span className="sr-only">{[date, MARK_WORDS[mark]].filter(Boolean).join(', ')}</span>
          {inside}
        </span>
      )}
    </div>
  )
}
