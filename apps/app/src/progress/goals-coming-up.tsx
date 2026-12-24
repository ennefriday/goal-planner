import type { ComingUp as Due } from '@goalwren/data'
import { countdownWords, type Day, shortDate } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { ClockAlert, Flag, Milestone } from 'lucide-react'
import { useState } from 'react'
import { ShowAll } from '../goals/section'
import { areaOf } from '../habits/area'

const FEW = 5

/** Due dates of goals and milestones, the soonest first. */
export function ComingUp({ due, today }: { due: readonly Due[]; today: Day }) {
  const [all, setAll] = useState(false)
  const shown = all ? due : due.slice(0, FEW)
  return (
    <div className="max-w-2xl">
      <h3 id="coming-up" className="pb-1 font-bold">
        Coming up
      </h3>
      <ul aria-labelledby="coming-up">
        {shown.map((item) => (
          <li key={item.id} className="border-line not-first:border-t">
            <DueLine item={item} today={today} />
          </li>
        ))}
      </ul>
      {shown.length < due.length && <ShowAll count={due.length} onClick={() => setAll(true)} />}
    </div>
  )
}

function DueLine({ item, today }: { item: Due; today: Day }) {
  const { type, id, title, day, goal } = item
  const Icon = type === 'goal' ? Flag : Milestone
  const late = day < today
  const content = (
    <>
      <span
        data-area={areaOf(item.area).area}
        className="grid size-9 shrink-0 place-items-center rounded-sm bg-area-tint"
      >
        <Icon
          role="img"
          aria-label={type === 'goal' ? 'Goal' : 'Milestone'}
          className="size-5"
          strokeWidth={2}
        />
      </span>
      {/* With large text the date goes under the name. */}
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="min-w-0 flex-1 basis-32">
          <span className="line-clamp-3 break-words font-semibold leading-tight">{title}</span>
          {type === 'milestone' && goal && (
            <span className="line-clamp-1 break-words text-label text-muted">{goal.title}</span>
          )}
        </span>
        <span className="text-label">
          <span className={cx('block', late ? 'font-bold' : 'font-semibold')}>
            {late && (
              <ClockAlert
                aria-hidden
                className="mr-1 inline size-4 align-[-0.15em]"
                strokeWidth={2.4}
              />
            )}
            {countdownWords(day, today)}
          </span>
          <span className="block text-muted">{shortDate(day, today)}</span>
        </span>
      </span>
    </>
  )
  const look = 'pressable -mx-2 flex min-h-14 items-center gap-3 rounded-md px-2 py-2.5'
  return type === 'goal' ? (
    <Link to="/goals/$id" params={{ id }} className={look}>
      {content}
    </Link>
  ) : (
    <Link to="/goals/milestones/$id" params={{ id }} className={look}>
      {content}
    </Link>
  )
}
