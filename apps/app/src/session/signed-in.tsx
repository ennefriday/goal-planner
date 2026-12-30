import { type Data, keepOnDevice, openData, type Sync, supabaseTransport } from '@goalwren/data'
import { DataProvider, useLive, useSyncStatus } from '@goalwren/data/react'
import { type Account, authState, connect, onAuthState } from '@goalwren/platform/auth'
import { ErrorState, Loading, toast } from '@goalwren/ui/components'
import { useNavigate } from '@tanstack/react-router'
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import { LockContext, useOpenLock } from '../lock/use-journal-lock'
import { SignIn } from '../sign-in/sign-in'
import { InstallFirst } from '../web/install-first'
import { type Session, SessionContext, type SignInAgain } from './context'
import { GettingReady } from './getting-ready'
import { cutShort, finishLeaving, leave } from './leave'
import { useMark } from './sync-mark'

/** Shows the sign-in screens, or opens the user's data and gives it to every screen inside. */
export function SignedIn({ children }: { children: ReactNode }) {
  const { account, checking, problem } = useSyncExternalStore(onAuthState, authState)
  const [unfinished, setUnfinished] = useState(cutShort)
  if (unfinished) return <FinishLeaving {...unfinished} onDone={() => setUnfinished(null)} />
  if (checking) return <Opening />
  if (!account) {
    const signIn = <SignIn problem={problem} />
    return import.meta.env.MODE === 'web' ? <InstallFirst>{signIn}</InstallFirst> : signIn
  }
  return (
    <OpenAccount key={account.id} account={account}>
      {children}
    </OpenAccount>
  )
}

const Opening = () => (
  <main>
    <Loading label="Opening">{null}</Loading>
  </main>
)

/** The app was closed in the middle of signing out. Nothing of the account shows until that is over. */
function FinishLeaving({
  id,
  discard,
  onDone,
}: {
  id: string
  discard: boolean
  onDone: () => void
}) {
  const navigate = useNavigate()
  const [failed, setFailed] = useState(false)
  const finish = useEffectEvent(() => {
    const goHome = () => navigate({ to: '/', replace: true })
    finishLeaving({ id, discard, goHome }).then(onDone, (error) => {
      console.error('Sign-out', error)
      setFailed(true)
    })
  })
  useEffect(() => finish(), [])
  if (!failed) return <Opening />
  return <Stopped title="Signing out isn’t finished">Reload to try again.</Stopped>
}

/** Opens the data on this device at once, and syncs behind it. No network is needed to get in. */
function OpenAccount({ account, children }: { account: Account; children: ReactNode }) {
  const [opened, setOpened] = useState<{ data: Data; sync: Sync }>()
  const [failed, setFailed] = useState(false)
  const [signedOutElsewhere, setSignedOutElsewhere] = useState(false)

  useEffect(() => {
    let left = false
    let close = () => {}
    openData(account.id).then(
      (data) => {
        if (left) return data.close()
        const sync = data.startSync(supabaseTransport(connect, account.id))
        close = () => {
          sync.stop()
          data.close()
        }
        data.onLost((how) => {
          sync.stop()
          if (how === 'deleted') setSignedOutElsewhere(true)
          // A newer version is open in another tab. Reloading brings it here too.
          else location.reload()
        })
        setOpened({ data, sync })
      },
      (error) => {
        console.error(error)
        if (!left) setFailed(true)
      },
    )
    return () => {
      left = true
      close()
    }
  }, [account.id])

  if (signedOutElsewhere) {
    return <Stopped title="You signed out in another tab">Reload to sign in again.</Stopped>
  }
  if (failed) {
    return (
      <Stopped title="Your data couldn’t open">
        Nothing is lost. Reloading usually fixes it.
      </Stopped>
    )
  }
  if (!opened) return <Opening />
  return (
    <Running account={account} {...opened}>
      {children}
    </Running>
  )
}

const Stopped = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className="mx-auto max-w-md px-4 pt-[max(2.5rem,env(safe-area-inset-top))]">
    <ErrorState title={title} onRetry={() => location.reload()} retryLabel="Reload">
      {children}
    </ErrorState>
  </main>
)

type RunningProps = { account: Account; data: Data; sync: Sync; children: ReactNode }

function Running({ account, data, sync, children }: RunningProps) {
  const auth = useSyncExternalStore(onAuthState, authState)
  const { phase } = useSyncStatus(sync)
  const mark = useMark(sync)
  const navigate = useNavigate()
  const lock = useOpenLock(account.id)
  const [again, setAgain] = useState<SignInAgain>()
  const [leaving, setLeaving] = useState(false)
  const ended = auth.ended || phase === 'signed_out'

  const session = useMemo<Session>(
    () => ({
      account,
      sync,
      mark,
      ended,
      signInAgain: (options = {}) => setAgain(options),
      signOut: async ({ discard = false } = {}) => {
        // The screens go first, because they read from what is about to be cleared.
        setLeaving(true)
        try {
          const goHome = () => navigate({ to: '/', replace: true })
          const isOut = await leave(
            { id: account.id, discard, goHome },
            async () => (await sync.signOut({ discard })).signedOut,
          )
          if (isOut) return
          toast('Something was changed just now and isn’t saved yet.')
        } catch (error) {
          console.error('Sign-out', error)
          toast('Couldn’t sign out. Try again.')
        }
        setLeaving(false)
      },
    }),
    [account, sync, mark, ended, navigate],
  )

  if (leaving) return <Opening />
  if (again) {
    return (
      <SignIn
        again={{
          account,
          forgotPin: again.forgotPin,
          onBack: () => setAgain(undefined),
          onDone: async () => {
            if (again.forgotPin) await lock.remove()
            setAgain(undefined)
            void sync.now()
          },
        }}
      />
    )
  }
  return (
    <DataProvider value={data}>
      <SessionContext value={session}>
        <LockContext value={lock}>
          <WhenReady>{children}</WhenReady>
        </LockContext>
      </SessionContext>
    </DataProvider>
  )
}

/** On a new device the screens wait until Today can be shown. After that they never wait again. */
function WhenReady({ children }: { children: ReactNode }) {
  const { value: ready } = useLive((data) => data.todayReady(), [])
  useEffect(() => {
    if (ready) keepOnDevice().catch((error) => console.warn('Storage', error))
  }, [ready])
  if (ready === undefined) return <Opening />
  return ready ? children : <GettingReady />
}
