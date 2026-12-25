import { cx, Sheet } from '@goalwren/ui/components'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  Ellipsis,
  Flag,
  ListChecks,
  type LucideIcon,
  NotebookPen,
  Repeat,
  Settings,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useKeyHints } from './keys/store'
import './nav-icon.css'

type Place = {
  to:
    | '/'
    | '/goals'
    | '/habits'
    | '/routines'
    | '/calendar'
    | '/journal'
    | '/progress'
    | '/settings'
  label: string
  Icon: LucideIcon
  /** Behind "More" on a phone. The sidebar has room for it. */
  inMore?: boolean
}
export const PLACES: Place[] = [
  { to: '/', label: 'Today', Icon: CalendarCheck },
  { to: '/goals', label: 'Goals', Icon: Flag },
  { to: '/habits', label: 'Habits', Icon: Repeat },
  { to: '/routines', label: 'Routines', Icon: ListChecks, inMore: true },
  { to: '/calendar', label: 'Calendar', Icon: CalendarDays, inMore: true },
  { to: '/journal', label: 'Journal', Icon: NotebookPen },
  { to: '/progress', label: 'Progress', Icon: ChartColumn, inMore: true },
  { to: '/settings', label: 'Settings', Icon: Settings, inMore: true },
]
const MORE = PLACES.filter(({ inMore }) => inMore)

const TAB =
  'flex h-16 flex-1 flex-col items-center justify-center gap-1 rounded-md font-semibold text-muted text-tab aria-[current]:text-ink desk:h-12 desk:flex-none desk:flex-row desk:justify-start desk:gap-3 desk:px-3 desk:text-body desk:aria-[current]:bg-bg'

const activeOptions = (to: string) => ({ exact: to === '/', includeSearch: false })

export const takesWholeScreen = (path: string) => /^\/(routines\/.|review|welcome)/.test(path)

/** Bottom tabs on a phone, a sidebar on a desktop. */
export function Nav() {
  const [open, setOpen] = useState(false)
  const path = useRouterState({ select: ({ location }) => location.pathname })
  const hints = useKeyHints()
  // Running a routine, the look back at a week and the welcome take the whole screen, with their own way out.
  if (takesWholeScreen(path)) return null
  const isInMore = MORE.some(({ to }) => path.startsWith(to))
  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 flex border-line border-t bg-bg pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] desk:inset-y-0 desk:right-auto desk:w-60 desk:flex-col desk:gap-1 desk:border-t-0 desk:bg-surface desk:p-4 desk:pl-[calc(1rem+env(safe-area-inset-left))]"
      >
        <p className="hidden px-3 pt-2 pb-6 font-extrabold text-title desk:block">Goalwren</p>
        {PLACES.map(({ to, label, Icon, inMore }, index) => (
          <Lively key={to} label={label} Icon={Icon}>
            {(content, play) => (
              <Link
                to={to}
                activeOptions={activeOptions(to)}
                onClick={play}
                title={hints ? `${label} (${index + 1})` : undefined}
                className={cx(TAB, inMore && 'max-desk:hidden', to === '/settings' && 'mt-auto')}
              >
                {content}
              </Link>
            )}
          </Lively>
        ))}
        <Lively label="More" Icon={Ellipsis}>
          {(content, play) => (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-current={isInMore || undefined}
              onClick={() => {
                play()
                setOpen(true)
              }}
              className={cx(TAB, 'desk:hidden')}
            >
              {content}
            </button>
          )}
        </Lively>
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} title="More">
        <ul className="-mx-2">
          {MORE.map(({ to, label, Icon }) => (
            <li key={to}>
              <Link
                to={to}
                activeOptions={activeOptions(to)}
                onClick={() => setOpen(false)}
                className="pressable flex min-h-14 w-full items-center gap-4 rounded-md px-2 font-semibold aria-[current]:bg-surface"
              >
                <Icon aria-hidden className="size-6 shrink-0" strokeWidth={2} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  )
}

type LivelyProps = {
  label: string
  Icon: LucideIcon
  children: (content: ReactNode, play: () => void) => ReactNode
}

/** An icon with its name. The icon moves once each time `play` is called (see nav-icon.css). */
function Lively({ label, Icon, children }: LivelyProps) {
  const [plays, setPlays] = useState(0)
  return children(
    <>
      {/* A new key starts the movement again, also when the last one hasn't finished. */}
      <span
        key={plays}
        className="nav-icon"
        data-play={plays > 0 ? label.toLowerCase() : undefined}
      >
        <Icon aria-hidden size={22} strokeWidth={2} />
      </span>
      {label}
    </>,
    () => setPlays(plays + 1),
  )
}
