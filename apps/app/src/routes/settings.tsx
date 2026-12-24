import {
  createFileRoute,
  Link,
  Navigate,
  Outlet,
  useRouter,
  useRouterState,
} from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { SettingsList } from '../settings/list'
import { PAGES } from '../settings/pages'
import { useWide } from '../settings/use-wide'
import { Screen } from '../shell/screen'

export const Route = createFileRoute('/settings')({ component: Settings })

/** A phone shows the list, then one page. From 768px the list stays beside the page. */
function Settings() {
  const path = useRouterState({ select: ({ location }) => location.pathname })
  const wide = useWide()
  const page = PAGES.find(({ to }) => path.replace(/\/$/, '') === to)
  const index = path.replace(/\/$/, '') === '/settings'
  if (wide && index) return <Navigate to="/settings/account" replace />
  const alone = !wide && page
  return (
    <Screen title={alone ? page.label : 'Settings'} bar={alone && <BackToList />}>
      <div className="min-[48rem]:grid min-[48rem]:grid-cols-[15rem_minmax(0,1fr)] min-[48rem]:items-start min-[48rem]:gap-8">
        {(wide || index) && <SettingsList />}
        {page && (
          <section
            key={page.to}
            aria-label={page.label}
            className="flex min-w-0 max-w-md animate-rise-in flex-col gap-3"
          >
            {wide && <h2 className="font-bold text-title">{page.label}</h2>}
            <page.Page />
          </section>
        )}
        {!page && !index && <Outlet />}
      </div>
    </Screen>
  )
}

function BackToList() {
  const router = useRouter()
  // Coming from the list, this is one step back. From anywhere else it opens the list in this page's place.
  const fromList = useRouterState({
    select: ({ location }) => (location.state as { fromList?: boolean }).fromList,
  })
  return (
    <Link
      to="/settings"
      replace
      onClick={(event) => {
        if (!fromList) return
        event.preventDefault()
        router.history.back()
      }}
      className="pressable group -ml-2.5 flex min-h-11 w-fit items-center gap-2 rounded-md px-2.5 font-bold"
    >
      <ArrowLeft
        aria-hidden
        className="size-5 transition-transform duration-(--time-tick) ease-out group-active:-translate-x-1"
        strokeWidth={2.4}
      />
      Settings
    </Link>
  )
}
