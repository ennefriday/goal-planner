import type { Welcome as Progress, WelcomeWords } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { WELCOME_STEPS, type WelcomeStep, welcomeStep, welcomeWay } from '@goalwren/domain'
import { addedEntries, cx, ErrorState } from '@goalwren/ui/components'
import { Navigate, useCanGoBack, useRouter } from '@tanstack/react-router'
import { type ComponentType, useEffect, useRef, useState } from 'react'
import { problemOf } from '../problem'
import { QuietButton, Way } from '../routines/run-parts'
import { PLACES } from '../shell/nav'
import { AreasStep } from './areas-step'
import { EndStep } from './end-step'
import { GoalStep } from './goal-step'
import { HabitStep } from './habit-step'
import { StartStep } from './start-step'
import { StepTiles } from './step-tiles'
import './welcome.css'

type Point = { x: number; y: number }
/** `today` opens Today. `away` does too, or goes back to where the welcome was opened again. */
type Leaving = 'today' | 'away'

export type StepProps = {
  now: Progress
  /** Shows what is chosen or typed, and keeps it on the device. */
  edit: (words: WelcomeWords) => void
  /** To the next step or the one before. `from` is where the last screen's colour runs out from. */
  move: (by: 1 | -1, from?: Point) => void
  /** Saves something and goes to the step that this gives back, or says what is wrong. */
  save: (work: () => Promise<Progress>) => void
  leave: (how: Leaving) => void
  /** Why saving didn't work. */
  problem: string
  from?: Point
}

const SCREENS: Record<WelcomeStep, ComponentType<StepProps>> = {
  areas: AreasStep,
  goal: GoalStep,
  habit: HabitStep,
  start: StartStep,
  end: EndStep,
}

/** The first minutes: five short steps, each saved as it is left (see docs/ONBOARDING.md). */
export function Welcome() {
  const { welcome } = useData()
  const router = useRouter()
  const [first, setFirst] = useState<Progress | null>()
  const [error, setError] = useState<unknown>()

  useEffect(() => {
    welcome.open().then(setFirst, setError)
    // The menu isn't here to fetch these, and the connection may be gone by the time it is.
    for (const { to } of PLACES) void router.preloadRoute({ to })
    // The bell on Today.
    void router.preloadRoute({ to: '/news' })
  }, [welcome, router])

  if (error) {
    return (
      <div className="mx-auto max-w-md px-4 pt-10">
        <ErrorState title="The welcome couldn’t open" onRetry={() => location.reload()}>
          Nothing is lost. Reloading usually fixes it.
        </ErrorState>
      </div>
    )
  }
  if (first === null) return <Navigate to="/" replace />
  return first && <Steps first={first} />
}

function Steps({ first }: { first: Progress }) {
  const { welcome } = useData()
  const [{ now, back, from }, show] = useState<{ now: Progress; back: boolean; from?: Point }>({
    now: first,
    back: false,
  })
  const [problem, setProblem] = useState('')
  const [leaving, setLeaving] = useState<Leaving>()
  const saving = useRef<Promise<void>>(undefined)
  const screen = useRef<HTMLDivElement>(null)
  useLeaving(leaving && (leaving === 'away' && now.again ? 'back' : 'today'))

  // biome-ignore lint/correctness/useExhaustiveDependencies: each step begins at its top
  useEffect(() => {
    screen.current?.scrollTo(0, 0)
  }, [now.step])

  const hasHabit = now.habit.id !== null
  /** One save at a time, so a second tap on Next does nothing. */
  const run = <T,>(work: () => Promise<T>, then: (value: T) => void) => {
    saving.current ??= work()
      .then(
        (value) => {
          setProblem('')
          then(value)
        },
        (error) => setProblem(problemOf(error)),
      )
      .finally(() => {
        saving.current = undefined
      })
  }
  const save = (work: () => Promise<Progress>, from?: Point) =>
    run(work, (next) => {
      const back = WELCOME_STEPS.indexOf(next.step) < WELCOME_STEPS.indexOf(now.step)
      show({ now: next, back, from })
    })
  const props: StepProps = {
    now,
    problem,
    from,
    save,
    move: (by, from) => save(() => welcome.go(welcomeStep(now.step, by, hasHabit)), from),
    edit: ({ areas = now.areas, goal, habit }) => {
      setProblem('')
      const next = {
        ...now,
        areas,
        goal: { ...now.goal, ...goal },
        habit: { ...now.habit, ...habit },
      }
      show({ now: next, back, from })
      welcome.keep({ areas, goal, habit }).catch((error) => console.error('Welcome', error))
    },
    leave: async (how) => {
      // What was just asked to be saved still is.
      await saving.current
      run(welcome.finish, () => setLeaving(how))
    },
  }

  const Screen = SCREENS[now.step]
  return (
    <div
      ref={screen}
      className="fixed inset-0 overflow-y-auto overflow-x-hidden overscroll-contain bg-bg"
    >
      {now.step === 'end' ? (
        <EndStep {...props} />
      ) : (
        <div className="mx-auto flex min-h-full w-full max-w-[44rem] flex-col px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] desk:pt-[8dvh]">
          <header className="flex min-h-12 flex-wrap items-center justify-between gap-x-4">
            <StepTiles step={now.step} areas={now.areas} />
            <div className="-mr-3 ml-auto">
              <QuietButton onClick={() => props.leave('away')}>Not now</QuietButton>
            </div>
          </header>
          <div
            key={now.step}
            className={cx(
              'flex flex-1 flex-col desk:flex-none',
              back ? '[--from:-28px]' : '[--from:28px]',
            )}
          >
            <Screen {...props} />
          </div>
        </div>
      )}
      {!leaving && (
        <Way count={welcomeWay(hasHabit).indexOf(now.step)} onBack={() => props.move(-1)} />
      )}
    </div>
  )
}

/** Opens the next screen, once the entries that the steps added to the browser's history are gone. */
function useLeaving(how: 'today' | 'back' | undefined) {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  // biome-ignore lint/correctness/useExhaustiveDependencies: it happens once
  useEffect(() => {
    if (!how) return
    let timer: ReturnType<typeof setTimeout>
    const look = () => {
      if (addedEntries() > 0) timer = setTimeout(look, 10)
      else if (how === 'back' && canGoBack) router.history.back()
      else void router.navigate({ to: '/', replace: true })
    }
    look()
    return () => clearTimeout(timer)
  }, [how])
}
