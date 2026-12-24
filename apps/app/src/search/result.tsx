import type { Found, Marked } from '@goalwren/data'
import { AreaIcon, cx } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { areaOf } from '../habits/area'
import { goalPath, milestonePath, planPath } from './paths'

const PAGES = {
  goals: goalPath,
  plans: planPath,
  milestones: milestonePath,
  habits: (id: string): string => `/habits/${id}`,
  routines: (id: string): string => `/routines/${id}`,
}

const LINE = 'pressable flex min-h-14 w-full items-start gap-3 py-3 text-left'

/** One thing found. It opens its own screen, or for a task its sheet. */
export function Result({ found, onTask }: { found: Found; onTask: (id: string) => void }) {
  const { type, id } = found
  if (type === 'tasks') {
    return (
      <button type="button" className={LINE} onClick={() => onTask(id)}>
        <Words found={found} />
      </button>
    )
  }
  return (
    <Link to={PAGES[type](id)} className={LINE}>
      <Words found={found} />
    </Link>
  )
}

/** Bold and underlined, so a match shows without its colour. */
export function Marks({ parts }: { parts: Marked[] }) {
  // A piece is told apart by where it starts.
  let start = 0
  return parts.map(({ text, match }) => {
    const key = start
    start += text.length
    return match ? (
      <mark
        key={key}
        className="bg-transparent font-extrabold text-ink underline underline-offset-2"
      >
        {text}
      </mark>
    ) : (
      text
    )
  })
}

function Words({ found }: { found: Found }) {
  const { area, areaName, areaIcon } = areaOf(found.area)
  const about = [found.goal, found.archived && 'Archived'].filter(Boolean).join(' · ')
  return (
    <>
      <span
        data-area={area}
        className="grid size-10 shrink-0 place-items-center rounded-sm bg-area-tint text-ink"
      >
        <AreaIcon area={area} icon={areaIcon} label={areaName} size="sm" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cx('break-words font-semibold', !found.extract && !about && 'py-2')}>
          <Marks parts={found.marks} />
        </span>
        {found.extract && (
          <span className="break-words text-label text-muted">
            <Marks parts={found.extract} />
          </span>
        )}
        {about && <span className="break-words font-semibold text-label text-muted">{about}</span>}
      </span>
    </>
  )
}
