import { cx, Sheet } from '@goalwren/ui/components'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  ChartColumn,
  Ellipsis,
  Flag,
  ListChecks,
  type LucideIcon,
  NotebookPen,
  Repeat,
  Settings,
  Sun,
} from 'lucide-react'
import { useState } from 'react'

type Place = {
  to: '/' | '/goals' | '/habits' | '/routines' | '/journal' | '/progress' | '/settings'
  label: string
  Icon: LucideIcon
  /** Behind "More" on a phone. The sidebar has room for it. */
  inMore?: boolean
}
const PLACES: Place[] = [
  { to: '/', label: 'Today', Icon: Sun },
  { to: '/goals', label: 'Goals', Icon: Flag },
  { to: '/habits', label: 'Habits', Icon: Repeat },
  { to: '/routines', label: 'Routines', Icon: ListChecks, inMore: true },
  { to: '/journal', label: 'Journal', Icon: NotebookPen },
  { to: '/progress', label: 'Progress', Icon: ChartColumn, inMore: true },
  { to: '/settings', label: 'Settings', Icon: Settings, inMore: true },
]
const MORE = PLACES.filter(({ inMore }) => inMore)

const TAB =
  'flex h-16 flex-1 flex-col items-center justify-center gap-1 rounded-md font-semibold text-muted text-tab aria-[current]:text-ink desk:h-12 desk:flex-none desk:flex-row desk:justify-start desk:gap-3 desk:px-3 desk:text-body desk:aria-[current]:bg-bg'

const activeOptions = (to: string) => ({ exact: to === '/', includeSearch: false })

/** Bottom tabs on a phone, a sidebar on a desktop. */
export function Nav() {
  const [open, setOpen] = useState(false)
  const path = useRouterState({ select: ({ location }) => location.pathname })
  // Running a routine takes the whole screen, with its own way out.
  if (/^\/routines\/./.test(path)) return null
  const isInMore = MORE.some(({ to }) => path.startsWith(to))
  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 flex border-line border-t bg-bg pb-[env(safe-area-inset-bottom)] desk:inset-y-0 desk:right-auto desk:w-60 desk:flex-col desk:gap-1 desk:border-t-0 desk:bg-surface desk:p-4"
      >
        <p className="hidden px-3 pt-2 pb-6 font-extrabold text-title desk:block">Goalwren</p>
        {PLACES.map(({ to, label, Icon, inMore }) => (
          <Link
            key={to}
            to={to}
            activeOptions={activeOptions(to)}
            className={cx(TAB, inMore && 'max-desk:hidden', to === '/settings' && 'mt-auto')}
          >
            <Icon aria-hidden size={22} strokeWidth={2} />
            {label}
          </Link>
        ))}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-current={isInMore || undefined}
          onClick={() => setOpen(true)}
          className={cx(TAB, 'desk:hidden')}
        >
          <Ellipsis aria-hidden size={22} strokeWidth={2} />
          More
        </button>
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
