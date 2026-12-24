import {
  type Day,
  dayWords,
  MOODS,
  type WeekStart,
  weekdayName,
  weekdayOf,
  weekdaysFrom,
} from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { useState } from 'react'
import { MoodFace } from '../check-in/moods'
import './mood.css'

type MoodDaysProps = {
  /** Every day of the week or month, those ahead included. */
  days: readonly Day[]
  moods: ReadonlyMap<Day, number>
  today: Day
  weekStart: WeekStart
}

/** A face for each day with a check-in, under its weekday. A day without one keeps its number. */
export function MoodDays({ days, moods, today, weekStart }: MoodDaysProps) {
  const latest = days.findLastIndex((day) => moods.has(day))
  const [at, setAt] = useState<number>()
  const index = at ?? latest
  const picked = days[index] ?? days[0] ?? today
  const wordOf = (day: Day) =>
    MOODS[(moods.get(day) ?? 0) - 1] ?? (day > today ? 'still ahead' : 'no check-in')
  const dateOf = (day: Day) => dayWords(day, { weekday: 'long', day: 'numeric', month: 'long' })
  const weekdays = weekdaysFrom(weekStart)
  /** The first row begins on its weekday, so that each row is one week. */
  const column = weekdays.indexOf(weekdayOf(days[0] ?? today)) + 1
  const isWeek = days.length === 7

  return (
    <div className="max-w-xl">
      <p aria-hidden className="pb-3">
        <span className="inline-block font-bold first-letter:uppercase">{wordOf(picked)}</span>{' '}
        <span className="text-label text-muted">{dateOf(picked)}</span>
      </p>
      <div className="focus-ring-within relative rounded-sm">
        <div
          aria-hidden
          className="grid select-none grid-cols-7 gap-1"
          onPointerLeave={({ pointerType }) => pointerType === 'mouse' && setAt(undefined)}
        >
          {weekdays.map((weekday) => (
            <span key={weekday} className="pb-1 text-center font-semibold text-label text-muted">
              {weekdayName(weekday, 'narrow')}
            </span>
          ))}
          {days.map((day, place) => {
            const mood = moods.get(day)
            const look = () => setAt(place)
            return (
              <span
                key={day}
                onPointerEnter={look}
                onPointerDown={look}
                style={place === 0 ? { gridColumnStart: column } : undefined}
                className={cx(
                  'grid place-items-center rounded-md',
                  isWeek ? 'h-16' : 'h-12',
                  mood !== undefined && 'bg-surface',
                  place === index && 'outline-2 outline-ink -outline-offset-2',
                )}
              >
                {mood ? (
                  <MoodFace
                    mood={mood}
                    className={cx(
                      'mood-drawn transition-[scale] duration-(--time-pop) ease-pop',
                      // With large text a day can be narrower than its face.
                      'h-auto w-4/5',
                      isWeek ? 'max-w-8' : 'max-w-6',
                      place === index && 'scale-118',
                    )}
                  />
                ) : (
                  <span
                    className={cx('text-label', day === today ? 'font-extrabold' : 'text-muted')}
                  >
                    {Number(day.slice(8))}
                  </span>
                )}
              </span>
            )
          })}
        </div>
        {/* Reads every day out, and gives the arrow keys for free. Fingers and the mouse use the faces. */}
        <input
          type="range"
          aria-label="Mood by day"
          aria-valuetext={`${dateOf(picked)}, ${wordOf(picked)}`}
          min={0}
          max={days.length - 1}
          value={index}
          onChange={(event) => setAt(Number(event.target.value))}
          className="pointer-events-none absolute inset-0 size-full opacity-0"
        />
      </div>
    </div>
  )
}
