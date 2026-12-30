import type { SyncStatus } from '@goalwren/data'
import { useLive, useSyncStatus } from '@goalwren/data/react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, CircleAlert } from 'lucide-react'
import { changes } from '../account/section'
import { useJournalLock } from '../lock/use-journal-lock'
import { useSession } from '../session/context'
import { useTheme } from '../theme'
import { PAGES, type PageTo } from './pages'
import { useFullness } from './room'
import { dayEndWords, THEME_LABELS } from './words'

/** What needs a look comes before anything else: refused changes, then the ones still to be sent. */
function accountValue({ problems, waiting }: SyncStatus): { text: string; alert?: boolean } | null {
  const refused = new Set(problems.map((p) => `${p.table}:${p.rowId}`)).size
  if (refused > 0) return { text: `${refused} couldn’t sync`, alert: true }
  return waiting > 0 ? { text: `${changes(waiting)} waiting` } : null
}

/** The current value of each setting, where one says something. */
function useValues(): Partial<Record<PageTo, { text: string; alert?: boolean } | null>> {
  const { sync, ended } = useSession()
  const status = useSyncStatus(sync)
  const theme = useTheme((state) => state.theme)
  const lock = useJournalLock()
  const percent = useFullness()
  const { value } = useLive(async (data) => {
    const [profile, notifications, areas] = await Promise.all([
      data.profile.get(),
      data.notificationSettings.all(),
      data.categories.list(),
    ])
    return { profile, notifications, own: areas.filter((area) => !area.isDefault).length }
  }, [])
  const text = (words: string | false | undefined) => (words ? { text: words } : null)
  return {
    '/settings/account': ended ? { text: 'Signed out', alert: true } : accountValue(status),
    '/settings/look': text(THEME_LABELS[theme]),
    '/settings/day': text(value && dayEndWords(value.profile.dayEndsAt)),
    '/settings/reminders': text(value && (value.notifications.enabled ? 'On' : 'Off')),
    '/settings/lock': text(lock.phase !== 'checking' && (lock.phase === 'off' ? 'Off' : 'On')),
    '/settings/areas': text(!!value?.own && `${value.own} of yours`),
    '/settings/data':
      percent === 100
        ? { text: 'Full', alert: true }
        : text(percent !== null && `${percent}% full`),
    '/settings/about': text(__APP_VERSION__),
  }
}

/** One line for each page: icon, name and, where useful, what is set now. */
export function SettingsList() {
  const values = useValues()
  return (
    <nav aria-label="Settings pages" className="min-w-0 self-start">
      <ul className="overflow-hidden rounded-lg bg-surface">
        {PAGES.map(({ to, label, Icon }) => {
          const value = values[to]
          return (
            <li key={to} className="border-bg not-first:border-t">
              <Link
                to={to}
                state={{ fromList: true } as object}
                className="group flex min-h-14 items-center gap-3 px-pad-md py-2 -outline-offset-3 aria-[current]:bg-primary aria-[current]:text-on-primary"
              >
                <Icon
                  aria-hidden
                  className="size-5 shrink-0 transition-[scale,rotate] duration-(--time-tick) ease-out group-hover:-rotate-6 group-active:scale-80"
                  strokeWidth={2}
                />
                {/* With large text the value takes a line of its own. */}
                <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3">
                  <span className="break-words font-bold">{label}</span>
                  {value && (
                    <span
                      key={value.text}
                      className="flex min-w-0 animate-fade-in items-center gap-1.5 break-words text-label text-muted group-aria-[current]:text-on-primary"
                    >
                      {value.alert && (
                        <CircleAlert aria-hidden className="size-4 shrink-0" strokeWidth={2.4} />
                      )}
                      {value.text}
                    </span>
                  )}
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-4 shrink-0 transition-transform duration-(--time-tick) ease-out group-hover:translate-x-0.5 group-active:translate-x-1"
                  strokeWidth={2.4}
                />
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
