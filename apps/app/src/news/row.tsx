import type { Badge, NewsItem } from '@goalwren/data'
import { badgeWords, type Day, deadlineNewsWords, weekWords } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { CalendarCheck, ClockAlert, Copy, Flag, type LucideIcon, Milestone } from 'lucide-react'
import type { ReactNode } from 'react'
import { LOOKS } from '../badges/look'
import { areaOf } from '../habits/area'
import { useJournalLock, useKeepPrivate } from '../lock/use-journal-lock'

const LOOK =
  'pressable -mx-2 flex min-h-16 w-[calc(100%+1rem)] flex-wrap items-center gap-x-3 gap-y-2 rounded-md px-2 py-2.5 text-left'
const STEP = {
  goal: { icon: Flag, name: 'Goal' },
  milestone: { icon: Milestone, name: 'Milestone' },
}

type RowProps = {
  item: NewsItem
  today: Day
  isNew: boolean
  onBadge: (badge: Badge) => void
}

/** One piece of news. A tap opens what it is about. */
export function NewsRow({ item, today, isNew, onBadge }: RowProps) {
  if (item.kind === 'badge') {
    const { icon, area } = LOOKS[item.badge.key]
    return (
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => onBadge(item.badge)}
        className={LOOK}
      >
        <Content icon={icon} area={area} filled isNew={isNew} line="Badge earned">
          {badgeWords(item.badge.key).name}
        </Content>
      </button>
    )
  }
  if (item.kind === 'journal') {
    return <JournalRow id={item.entryId} title={item.title} isNew={isNew} />
  }
  if (item.kind === 'review') {
    return (
      <Link to="/review" className={LOOK}>
        <Content icon={CalendarCheck} isNew={isNew} line={weekWords(item.week)}>
          Your week
        </Content>
      </Link>
    )
  }
  const { icon, name } = STEP[item.type]
  const { area } = areaOf(item.area)
  const done = item.kind === 'completed'
  const late = !done && item.due < today
  const content = (
    <Content
      icon={late ? ClockAlert : icon}
      area={area}
      filled={done}
      isNew={isNew}
      line={done ? `${name} completed` : deadlineNewsWords(item.type, item.due, today)}
    >
      {item.title}
    </Content>
  )
  const params = { id: item.itemId }
  return item.type === 'goal' ? (
    <Link to="/goals/$id" params={params} className={LOOK}>
      {content}
    </Link>
  ) : (
    <Link to="/goals/milestones/$id" params={params} className={LOOK}>
      {content}
    </Link>
  )
}

/** With the journal locked it names no entry. */
function JournalRow({ id, title, isNew }: { id: string; title: string | null; isNew: boolean }) {
  const { locked } = useJournalLock()
  useKeepPrivate(!locked)
  return (
    <Link to="/journal/$id" params={{ id }} className={LOOK} data-private={!locked || undefined}>
      <Content icon={Copy} isNew={isNew} line="Two versions to compare">
        {(!locked && title) || 'Journal entry'}
      </Content>
    </Link>
  )
}

type ContentProps = {
  icon: LucideIcon
  /** Without one, the tile has no colour of a life area. */
  area?: string
  /** Full colour for what was reached, pale for what is still to do. */
  filled?: boolean
  line: string
  isNew: boolean
  children: ReactNode
}

function Content({ icon: Icon, area, filled, line, isNew, children }: ContentProps) {
  return (
    <>
      <span className="relative shrink-0">
        <span
          data-area={area}
          className={cx(
            'grid size-11 place-items-center rounded-md',
            filled ? 'bg-area text-on-area' : area ? 'bg-area-tint' : 'bg-surface',
          )}
        >
          <Icon
            aria-hidden
            className={cx('size-5.5', isNew && 'animate-reward-tick')}
            strokeWidth={2.2}
          />
        </span>
        {isNew && (
          <span
            data-dot
            aria-hidden
            className="news-dot -top-1 -right-1 absolute size-3 rounded-full bg-primary ring-2 ring-bg"
          />
        )}
      </span>
      {/* With large text the words go under the tile. */}
      <span className="min-w-0 flex-1 basis-32">
        <span className="line-clamp-3 break-words font-semibold leading-tight">{children}</span>
        <span className="mt-0.5 block text-label text-muted">{line}</span>
        {isNew && <span className="sr-only">New</span>}
      </span>
    </>
  )
}
