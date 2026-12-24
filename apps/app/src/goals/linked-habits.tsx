import type { HabitSummary } from '@goalwren/data'
import { Link } from '@tanstack/react-router'
import { areaOf } from '../habits/area'
import { WeekSquares } from '../habits/squares'
import { Section } from './section'

/** The habits that carry the goal, with their last seven days. */
export function LinkedHabits({ habits }: { habits: HabitSummary[] }) {
  if (habits.length === 0) return null
  return (
    <Section title="Habits">
      <ul>
        {habits.map((item) => (
          <li key={item.habit.id} className="border-line not-first:border-t">
            <Link
              to="/habits/$id"
              params={{ id: item.habit.id }}
              data-area={areaOf(item.area).area}
              className="pressable -mx-2 flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 rounded-md px-2 py-3"
            >
              <span className="min-w-0 flex-1 basis-32 break-words font-semibold leading-tight">
                {item.habit.name}
                {item.status !== 'active' && (
                  <span className="block font-medium text-label text-muted">
                    {item.status === 'paused' ? 'Paused' : 'Ended'}
                  </span>
                )}
              </span>
              <span className="min-w-0">
                <WeekSquares week={item.week} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  )
}
