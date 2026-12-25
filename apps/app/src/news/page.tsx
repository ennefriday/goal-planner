import type { Badge, NewsItem } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import { addDays, type Day, isNewNews, longDate } from '@goalwren/domain'
import { EmptyState, ErrorState, IconButton, Loading, Skeleton } from '@goalwren/ui/components'
import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { BadgeSheet } from '../badges/mosaic'
import { usePartOfDay } from '../check-in/use-part-of-day'
import { useKept } from '../kept'
import { Screen } from '../shell/screen'
import { NewVersion } from '../updates/new-version'
import { useNewVersion } from '../updates/updates'
import './news.css'
import { NewsRow } from './row'
import { useVisit } from './use-visit'

/** What the bell lists: the last 30 days, newest first, under a heading for each day. */
export function NewsPage() {
  const today = useToday()
  return today ? <Open today={today} /> : <Frame>{waiting}</Frame>
}

function Open({ today }: { today: Day }) {
  // The week is offered from its last evening, so the list is read again when that comes.
  const part = usePartOfDay(today)
  const [tries, setTries] = useState(0)
  const { value, error } = useLive((data) => data.news.list(), [today, part, tries])
  const { items, since } = useVisit(useKept(value))
  const newVersion = useNewVersion()
  const [opened, setOpened] = useState<{ badge: Badge; open: boolean }>()

  if (error) {
    return (
      <Frame>
        <ErrorState title="Your news couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. Everything is still on this device.
        </ErrorState>
      </Frame>
    )
  }
  if (!items) return <Frame>{waiting}</Frame>
  return (
    <Frame>
      {/* It isn't stored, so it isn't in the list and the bell doesn't know of it. */}
      {newVersion && (
        <div className="pb-6">
          <NewVersion />
        </div>
      )}
      {items.length === 0 ? (
        !newVersion && <EmptyState>Nothing new.</EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          {byDay(items).map(([day, rows]) => (
            <Group key={day} title={dayTitle(day, today)}>
              {rows.map((item) => (
                <li key={item.id}>
                  <NewsRow
                    item={item}
                    today={today}
                    isNew={since !== undefined && isNewNews(item, since, today)}
                    onBadge={(badge) => setOpened({ badge, open: true })}
                  />
                </li>
              ))}
            </Group>
          ))}
        </div>
      )}
      {opened && (
        <BadgeSheet
          badge={opened.badge.key}
          earned={opened.badge}
          open={opened.open}
          onClose={() => setOpened({ ...opened, open: false })}
        />
      )}
    </Frame>
  )
}

const waiting = (
  <Loading>
    <div className="flex flex-col gap-2">
      {['a', 'b', 'c'].map((key) => (
        <Skeleton key={key} shape="row" />
      ))}
    </div>
  </Loading>
)

function Frame({ children }: { children: ReactNode }) {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const navigate = useNavigate()
  return (
    <Screen
      title="News"
      narrow
      bar={
        <div className="-mx-2.5 flex pb-2">
          <IconButton
            icon={ArrowLeft}
            label="Back"
            onClick={() => (canGoBack ? router.history.back() : void navigate({ to: '/' }))}
          />
        </div>
      }
    >
      {children}
    </Screen>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="pb-1 font-bold">
        {title}
      </h2>
      <ul>{children}</ul>
    </section>
  )
}

/** Newest first, so the days come in order. */
function byDay(items: NewsItem[]): [Day, NewsItem[]][] {
  const days = new Map<Day, NewsItem[]>()
  for (const item of items) days.set(item.day, [...(days.get(item.day) ?? []), item])
  return [...days].sort(([a], [b]) => b.localeCompare(a))
}

function dayTitle(day: Day, today: Day): string {
  if (day === today) return 'Today'
  return day === addDays(today, -1) ? 'Yesterday' : longDate(day, today)
}
