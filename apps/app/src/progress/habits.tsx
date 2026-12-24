import type { HabitProgress } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import { countWords, type Streak } from '@goalwren/domain'
import {
  AreaIcon,
  Button,
  Streak as Flame,
  ProgressBar,
  Roll,
  Skeleton,
} from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { areaOf } from '../habits/area'
import { streakWords } from '../habits/habit-words'
import { LiveBlock } from './block'
import { type BlockProps, nothingIn } from './blocks'

/** As many as fit a phone's screen. */
const FEW = 6

/** How much of its plan each habit kept, the best first. */
export function HabitsBlock({ span, today }: BlockProps) {
  const [all, setAll] = useState(false)
  const { value: streaks } = useLive((data) => data.progress.streaks(), [today])
  return (
    <LiveBlock
      title="Habits"
      counted="The planned days that were done, of those that have ended. Paused days are left out, and a habit of so many times a week or month counts once its week or month is over. Streaks are as of today."
      read={(data) => data.progress.habits(span)}
      deps={[span.start, span.unit, today]}
      wait={
        <div className="flex flex-col gap-2.5">
          <Skeleton shape="tile" />
          <Skeleton shape="tile" />
        </div>
      }
      empty={(value) => value.habits.length === 0 && nothingIn(value, 'Your habits show up here.')}
      line={({ percent }) =>
        percent !== null && (
          <>
            <span className="font-semibold text-ink">
              <Roll>{`${percent}%`}</Roll>
            </span>{' '}
            of what was planned
          </>
        )
      }
    >
      {({ habits, percent }) => {
        const shown = habits.slice(0, all ? undefined : FEW)
        const known = shown.filter(({ percent }) => percent !== null)
        const unsure = shown.filter(({ percent }) => percent === null)
        return (
          <>
            <Rows habits={known} streaks={streaks} />
            {unsure.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="font-semibold text-label text-muted">
                  {percent !== null && known.length === 0
                    ? 'Too little to say about each one yet'
                    : 'Too little to say yet'}
                </h3>
                <Rows habits={unsure} streaks={streaks} />
              </div>
            )}
            {habits.length > FEW && (
              <div>
                <Button variant="quiet" onClick={() => setAll(!all)}>
                  {all ? 'Show fewer' : `Show all ${habits.length}`}
                </Button>
              </div>
            )}
          </>
        )
      }}
    </LiveBlock>
  )
}

type RowsProps = { habits: HabitProgress[]; streaks: Map<string, Streak> | undefined }

const Rows = ({ habits, streaks }: RowsProps) =>
  habits.length > 0 && (
    <ul className="-my-1.5 grid grid-cols-1 gap-x-10 desk:grid-cols-2">
      {habits.map((item) => (
        <li key={item.habit.id} className="min-w-0">
          <HabitRow item={item} streak={streaks?.get(item.habit.id)} />
        </li>
      ))}
    </ul>
  )

type HabitRowProps = { item: HabitProgress; streak: Streak | undefined }

function HabitRow({ item: { habit, area: category, percent }, streak }: HabitRowProps) {
  const { area, areaName, areaIcon } = areaOf(category)
  return (
    <Link
      to="/habits/$id"
      params={{ id: habit.id }}
      data-area={area}
      className="pressable -mx-2 flex gap-3 rounded-md px-2 py-3"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-area-tint">
        <AreaIcon area={area} icon={areaIcon} label={areaName} />
      </span>
      <span className="@container flex min-w-0 flex-1 flex-col justify-center gap-1">
        <span className="line-clamp-2 break-words font-bold leading-tight">{habit.name}</span>
        {percent !== null && <ProgressBar label="Kept" value={percent} area={area} />}
        {streak && streak.best > 0 && (
          <span className="flex flex-wrap gap-x-3 font-semibold text-label">
            {streak.current > 0 && <Flame count={streak.current}>{streakWords(streak)}</Flame>}
            <span className="text-muted">
              {streak.current === streak.best
                ? 'Your best'
                : `Best: ${countWords(streak.best, streak.unit)}`}
            </span>
          </span>
        )}
      </span>
    </Link>
  )
}
