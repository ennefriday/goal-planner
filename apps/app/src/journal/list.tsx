import type { JournalDay } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import { type Day, dayWords } from '@goalwren/domain'
import {
  buttonClass,
  EmptyState,
  ErrorState,
  FloatingButton,
  IconButton,
  iconButtonClass,
  Loading,
  Skeleton,
} from '@goalwren/ui/components'
import { Link, useNavigate } from '@tanstack/react-router'
import { LockKeyhole, Plus, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CheckInLine } from '../check-in/check-in-line'
import { useKept } from '../kept'
import { LockOffer } from '../lock/offer'
import { useJournalLock } from '../lock/use-journal-lock'
import { Screen } from '../shell/screen'
import { EntryCard } from './entry-card'
import { prepareWriting } from './load-paper'
import { dayTitle } from './words'

// This file comes with the tab bar, so the editor is there before anyone taps "Write something".
prepareWriting()

const PAGE = 40

/** The journal: every day with something written, newest first. */
export function JournalList() {
  const today = useToday()
  const navigate = useNavigate()
  const { phase, lock } = useJournalLock()
  const [limit, setLimit] = useState(PAGE)
  const [tries, setTries] = useState(0)
  const { value, error } = useLive((data) => data.journal.days(limit), [limit, tries])
  const read = useKept(value)
  const ready = read && today
  const write = () => void navigate({ to: '/journal/new', search: {} })
  const some = ready && read.days.length > 0

  return (
    <>
      <Screen
        title="Journal"
        waiting={!error && !ready}
        action={
          some && (
            <div className="-mr-2.5 flex items-center gap-2 desk:mr-0">
              {phase === 'open' && (
                <IconButton icon={LockKeyhole} label="Lock now" onClick={lock.lockNow} />
              )}
              <Link
                to="/journal/search"
                aria-label="Search your journal"
                title="Search your journal"
                className={iconButtonClass}
              >
                <Search aria-hidden className="size-6" strokeWidth={2} />
              </Link>
              <Link to="/journal/new" search={{}} className={`${buttonClass()} max-desk:hidden`}>
                New entry
              </Link>
            </div>
          )
        }
      >
        {error ? (
          <ErrorState title="Your journal couldn’t open" onRetry={() => setTries(tries + 1)}>
            Nothing is lost. It is still on this device.
          </ErrorState>
        ) : !ready ? (
          <Loading>
            <div className="flex max-w-3xl flex-col gap-2.5">
              <Skeleton shape="title" />
              <Skeleton shape="tile" />
              <Skeleton shape="tile" />
            </div>
          </Loading>
        ) : some ? (
          <div className="max-w-3xl pb-20 desk:pb-0">
            <LockOffer />
            <div className="flex flex-col gap-8">
              {read.days.map((day) => (
                <DaySection key={day.day} {...day} today={today} />
              ))}
            </div>
            {read.more && (
              // Keyed, so that it looks again after each page.
              <More key={read.days.length} onReach={() => setLimit(limit + PAGE)} />
            )}
          </div>
        ) : (
          <EmptyState
            action={
              <Link to="/journal/new" search={{}} className={buttonClass()}>
                Write something
              </Link>
            }
          >
            Your thoughts, kept private.
          </EmptyState>
        )}
      </Screen>
      {some && <FloatingButton icon={Plus} label="New entry" onClick={write} />}
    </>
  )
}

function DaySection({ day, entries, checkedIn, today }: JournalDay & { today: Day }) {
  return (
    <section
      aria-labelledby={`day-${day}`}
      className="desk:grid desk:grid-cols-[7.5rem_1fr] desk:gap-6"
    >
      <h2 id={`day-${day}`} className="pb-3 desk:pt-pad-md font-bold leading-tight">
        <span className="desk:sr-only">{dayTitle(day, today)}</span>
        <DayMark day={day} today={today} />
      </h2>
      <div className="flex min-w-0 flex-col gap-2.5">
        {checkedIn && (
          <div className="rounded-lg border border-line p-pad-md empty:hidden">
            <CheckInLine day={day} />
          </div>
        )}
        {entries.map((item) => (
          <EntryCard key={item.entry.id} item={item} />
        ))}
      </div>
    </section>
  )
}

/** The day as in a paper diary, in the free space beside the entries. */
function DayMark({ day, today }: { day: Day; today: Day }) {
  const sameYear = day.slice(0, 4) === today.slice(0, 4)
  return (
    <span aria-hidden className="hidden flex-col desk:flex">
      <span className="font-extrabold text-heading leading-none">
        {dayWords(day, { day: 'numeric' })}
      </span>
      <span className="pt-1.5 font-semibold text-label text-muted">
        {dayWords(day, { weekday: 'long' })}
      </span>
      <span className="font-semibold text-label text-muted">
        {dayWords(day, { month: 'long', ...(!sameYear && { year: 'numeric' }) })}
      </span>
    </span>
  )
}

/** Brings the next days in just before someone gets to the end. */
function More({ onReach }: { onReach: () => void }) {
  const end = useRef<HTMLButtonElement>(null)
  const reach = useRef(onReach)
  useEffect(() => {
    if (!end.current) return
    const watch = new IntersectionObserver(
      ([seen]) => {
        if (!seen?.isIntersecting) return
        watch.disconnect()
        reach.current()
      },
      { rootMargin: '800px' },
    )
    watch.observe(end.current)
    return () => watch.disconnect()
  }, [])
  return (
    <button
      ref={end}
      type="button"
      onClick={onReach}
      className="pressable mt-8 min-h-11 rounded-sm font-bold underline decoration-2 underline-offset-4"
    >
      Show older days
    </button>
  )
}
