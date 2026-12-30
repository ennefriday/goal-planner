import { buttonClass, EmptyState, ErrorState, Toaster } from '@goalwren/ui/components'
import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { Rewards } from '../badges/rewards'
import { CrashQuestion } from '../crashes/question'
import { WelcomeFirst } from '../onboarding/welcome-first'
import { TellOthers } from '../push/tell-others'
import { Reminders } from '../reminders/reminders'
import { SignedIn } from '../session/signed-in'
import { Keys } from '../shell/keys/keys'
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
      <SignedIn>
        <Reminders />
        <TellOthers />
        <WelcomeFirst>
          <main className="pb-[calc(4rem+env(safe-area-inset-bottom))] desk:pb-0 desk:pl-60">
            <Outlet />
          </main>
          <Nav />
          <Keys />
          <Rewards />
        </WelcomeFirst>
      </SignedIn>
      <Toaster />
    </>
  )
}

function NotFound() {
  return (
    <Screen title="Not found">
      <EmptyState
        action={
          <Link to="/" className={buttonClass()}>
            Go to Today
          </Link>
        }
      >
        This screen doesn’t exist.
      </EmptyState>
    </Screen>
  )
}

function Failed() {
  return (
    <Screen title="Something broke">
      <ErrorState
        title="This screen couldn’t open"
        onRetry={() => location.reload()}
        retryLabel="Reload"
      >
        Reloading usually fixes it.
      </ErrorState>
      <CrashQuestion />
      {/* This takes the place of `Root`, with its messages. */}
      <Toaster />
    </Screen>
  )
}
