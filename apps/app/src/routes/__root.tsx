import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { Nav } from '../shell/nav'
import { Screen } from '../shell/screen'

export const Route = createRootRoute({
  component: Root,
  notFoundComponent: NotFound,
  errorComponent: Failed,
})

function Root() {
  return (
    <>
      <main className="pb-[calc(4rem+env(safe-area-inset-bottom))] desk:pb-0 desk:pl-60">
        <Outlet />
      </main>
      <Nav />
    </>
  )
}

function NotFound() {
  return (
    <Screen title="Not found">
      <p className="pb-6 text-muted">This screen doesn’t exist.</p>
      <Link
        to="/"
        className="inline-flex h-13 items-center rounded-md bg-primary px-6 font-bold text-on-primary"
      >
        Go to Today
      </Link>
    </Screen>
  )
}

function Failed() {
  return (
    <Screen title="Something broke">
      <p className="pb-6 text-muted">This screen couldn’t open. Reloading usually fixes it.</p>
      <button
        type="button"
        onClick={() => location.reload()}
        className="h-13 rounded-md bg-primary px-6 font-bold text-on-primary"
      >
        Reload
      </button>
    </Screen>
  )
}
