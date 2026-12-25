import type { Found, Marked } from '@goalwren/data'
import { AreaIcon, cx } from '@goalwren/ui/components'
import { areaOf } from '../habits/area'
import { goalPath, milestonePath, planPath } from './paths'

const PAGES = {
  goals: goalPath,
  plans: planPath,
  milestones: milestonePath,
  habits: (id: string): string => `/habits/${id}`,
  routines: (id: string): string => `/routines/${id}`,
}

/** Its own screen. A task has none: it opens in its sheet. */
export const pageOf = ({ type, id }: Found): string | null =>
  type === 'tasks' ? null : PAGES[type](id)

/** The square in front of a line. It grows a little on the chosen one. */
export const BADGE =
  'grid size-10 shrink-0 place-items-center rounded-sm transition-[scale] duration-(--time-tick) ease-pop motion-safe:group-aria-selected:scale-110'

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

/** What one found thing shows: its area, its name, a piece of its text and where it belongs. */
export function Words({ found }: { found: Found }) {
  const { area, areaName, areaIcon } = areaOf(found.area)
  const about = [found.goal, found.archived && 'Archived'].filter(Boolean).join(' · ')
  return (
    <>
      <span data-area={area} className={cx(BADGE, 'bg-area-tint text-ink')}>
        <AreaIcon area={area} icon={areaIcon} label={areaName} size="sm" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="break-words font-semibold">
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
