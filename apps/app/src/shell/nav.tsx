import { Link } from '@tanstack/react-router'
import { ChartColumn, Flag, NotebookPen, Repeat, Settings, Sun } from 'lucide-react'

const TABS = [
  { to: '/', label: 'Today', Icon: Sun },
  { to: '/goals', label: 'Goals', Icon: Flag },
  { to: '/habits', label: 'Habits', Icon: Repeat },
  { to: '/journal', label: 'Journal', Icon: NotebookPen },
  { to: '/progress', label: 'Progress', Icon: ChartColumn },
] as const

/** Bottom tabs on a phone, a sidebar on a desktop. */
export function Nav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 flex border-line border-t bg-bg pb-[env(safe-area-inset-bottom)] desk:inset-y-0 desk:right-auto desk:w-60 desk:flex-col desk:gap-1 desk:border-t-0 desk:bg-surface desk:p-4"
    >
      <p className="hidden px-3 pt-2 pb-6 font-extrabold text-title desk:block">Goalwren</p>
      {TABS.map(({ to, label, Icon }) => (
        <Link
          key={to}
          to={to}
          activeOptions={{ exact: to === '/', includeSearch: false }}
          className="flex h-16 flex-1 flex-col items-center justify-center gap-1 rounded-md font-semibold text-muted text-tab aria-[current=page]:text-ink desk:h-12 desk:flex-none desk:flex-row desk:justify-start desk:gap-3 desk:px-3 desk:text-body desk:aria-[current=page]:bg-bg"
        >
          <Icon aria-hidden size={22} strokeWidth={2} />
          {label}
        </Link>
      ))}
      <Link
        to="/settings"
        className="mt-auto hidden h-12 items-center gap-3 rounded-md px-3 font-semibold text-muted aria-[current=page]:bg-bg aria-[current=page]:text-ink desk:flex"
      >
        <Settings aria-hidden size={22} strokeWidth={2} />
        Settings
      </Link>
    </nav>
  )
}
