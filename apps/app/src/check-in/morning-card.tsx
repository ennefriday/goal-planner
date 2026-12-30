import type { DayPlan } from '@goalwren/data'
import { MOST_TOP } from '@goalwren/domain'
import { cx, IconButton } from '@goalwren/ui/components'
import { Star, X } from 'lucide-react'
import { useKeepPrivate } from '../lock/use-journal-lock'
import { Opener } from './opener'

type MorningCardProps = {
  tasks: DayPlan['tasks']
  done: boolean
  /** Yesterday's line, unless the journal is locked. */
  improve: string | null
  onOpen: () => void
  onPutAway: () => void
}

const COUNT = ['', 'one task', 'two tasks', 'three tasks'][MOST_TOP]

export function MorningCard({ tasks, done, improve, onOpen, onPutAway }: MorningCardProps) {
  const chosen = tasks.filter(({ isTop }) => isTop).map(({ task }) => task.title)
  const asks = !done && improve
  useKeepPrivate(!!asks)
  const star = (
    <Star
      aria-hidden
      className={cx('shrink-0', done ? 'size-5 fill-current' : 'size-6')}
      strokeWidth={2}
    />
  )
  return (
    <div className={cx('flex items-start', !done && 'max-w-xl rounded-lg bg-surface')}>
      {/* The same button before and after, so that the sheet can give the focus back to it. */}
      <Opener icon={star} quiet={done} onOpen={onOpen}>
        {done ? (
          <Chosen names={chosen} />
        ) : (
          <>
            <span className="block pt-px font-bold text-title">What matters today?</span>
            <span className="mt-1 line-clamp-2 break-words text-label text-muted">
              {asks ? (
                <>
                  From yesterday:{' '}
                  <span data-private className="font-semibold text-ink">
                    “{improve}”
                  </span>
                </>
              ) : (
                `Choose up to ${COUNT}.`
              )}
            </span>
          </>
        )}
      </Opener>
      {!done && (
        <div className="p-2">
          <IconButton icon={X} label="Put away for this morning" onClick={onPutAway} />
        </div>
      )}
    </div>
  )
}

/** One line, whatever the names are. They all have a star in the list below. */
function Chosen({ names: [first, ...others] }: { names: string[] }) {
  if (!first) return <span className="text-muted">Nothing special today</span>
  return (
    <>
      <span className="sr-only">What matters today: {[first, ...others].join(', ')}</span>
      <span aria-hidden className="flex gap-1">
        <span className="truncate font-semibold">{first}</span>
        {others.length > 0 && <span className="shrink-0 text-muted">and {others.length} more</span>}
      </span>
    </>
  )
}
