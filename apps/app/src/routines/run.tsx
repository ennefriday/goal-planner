import type { RoutineDetails, RoutineStep } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import {
  addDays,
  amountWords,
  type Day,
  dayWords,
  parseNumber,
  passedOver,
  recentDay,
  runWords,
} from '@goalwren/domain'
import type { Area } from '@goalwren/ui/areas'
import {
  Button,
  buttonClass,
  cx,
  ErrorState,
  Loading,
  Skeleton,
  TickMark,
  useBackToClose,
} from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, Check, Pencil } from 'lucide-react'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { areaOf } from '../habits/area'
import { useKept } from '../kept'
import { showProblem } from '../problem'
import { AmountField } from './amount-field'
import { RunFrame, useLeave } from './run-frame'
import { StepLine } from './step-line'
import { useRoutineSheet } from './use-routine-sheet'
import { useRun } from './use-run'
import { passedWords } from './words'

type RunScreenProps = {
  id: string
  /** The day in the address. Anything but one of the two days before means today. */
  asked: Day | undefined
}

/** One routine, a step at a time. */
export function RunScreen({ id, asked }: RunScreenProps) {
  const today = useToday()
  return today ? <Run id={id} first={recentDay(asked, today)} today={today} /> : <Opening />
}

const Opening = () => (
  <RunFrame title="Routine" className="bg-bg">
    <Loading>
      <div className="flex flex-col gap-4 pt-10">
        <Skeleton />
        <Skeleton shape="title" />
      </div>
    </Loading>
  </RunFrame>
)

type RunProps = { id: string; first: Day; today: Day }

/**
 * A run belongs to the day it was opened on, so the last steps of an evening still count for that evening after
 * midnight. Coming back to the app on another day starts that day's run.
 */
function Run({ id, first, today }: RunProps) {
  const data = useData()
  const [day, setDay] = useState(first)
  const [tries, setTries] = useState(0)
  const { value, error } = useLive(
    // With its day, as the last answer stays on the screen while another day is read.
    async (d) => ({ day, details: await d.routines.get(id, day) }),
    [id, day, tries],
  )
  const run = useKept(value)

  /** An earlier day that was asked for stays. */
  const [follows] = useState(first === today)
  useEffect(() => {
    if (!follows) return
    const look = () => {
      if (document.visibilityState === 'visible') void data.today().then(setDay)
    }
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [data, follows])

  if (error) {
    return (
      <RunFrame title="Routine" className="bg-bg">
        <Middle>
          <ErrorState title="This routine couldn’t open" onRetry={() => setTries(tries + 1)}>
            Nothing is lost. It is still on this device.
          </ErrorState>
        </Middle>
      </RunFrame>
    )
  }
  if (!run) return <Opening />
  const { details } = run
  if (!details) return <Missing id={id} />
  if (details.steps.length === 0) return <NoSteps details={details} />
  return (
    <Steps
      key={run.day}
      details={details}
      day={run.day}
      today={today}
      onToday={() => setDay(today)}
    />
  )
}

const Middle = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-1 flex-col justify-center py-8">{children}</div>
)

type StepsProps = { details: RoutineDetails; day: Day; today: Day; onToday: () => void }

/** How long a second tap on Done is taken for part of the first, and not for the next step. */
const ONE_TAP = 300

function Steps({ details, day, today, onToday }: StepsProps) {
  const { steps, step, index, trail, goOn, back, answer } = useRun(details, day)
  const { area } = areaOf(details.area)
  const { name } = details.routine
  /** What is typed for the step on the screen, once it is touched. */
  const [typed, setTyped] = useState<{ id: string; value: string }>()
  const [wrong, setWrong] = useState(false)
  const amountField = useRef<HTMLInputElement>(null)
  const settling = useSettling(step?.id ?? '')
  const title = useRef<HTMLHeadingElement>(null)
  // With large text the buttons are further down, and the next step would begin out of sight.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs for each new step
  useEffect(() => {
    title.current?.scrollIntoView({ block: 'nearest' })
  }, [step?.id])

  const move = (go: () => void) => {
    setTyped(undefined)
    setWrong(false)
    go()
  }

  if (index === null || !step) {
    return (
      <Ending details={{ ...details, steps }} area={area} fresh={trail.length > 0}>
        {back && <BackButton onClick={back} />}
        <Way count={trail.length} onBack={back} />
      </Ending>
    )
  }

  const { amount, state } = step
  const value = typed?.id === step.id ? typed.value : String(amount?.now ?? 0)
  const touched = amount !== null && value !== String(amount.now)
  const total = touched ? parseNumber(value) : undefined
  const main =
    total === 0
      ? 'Not done'
      : state === 'done' && !touched
        ? 'Next'
        : amount && !Number.isNaN(total)
          ? `Done, ${amountWords(total ?? amount.target, amount.target, amount.unit)}`
          : 'Done'

  const press = (event: FormEvent) => {
    event.preventDefault()
    if (Number.isNaN(total)) {
      setWrong(true)
      amountField.current?.focus()
    } else if (total === 0) move(() => answer('open', 0))
    else if (state === 'done' && !touched) move(goOn)
    else move(() => answer('done', total))
  }

  const passed = state === 'open' ? passedOver(steps, index) : []
  return (
    <RunFrame
      title={name}
      className="bg-area-tint"
      area={area}
      aside={
        <p className="shrink-0 font-bold">
          {index + 1} of {steps.length}
        </p>
      }
    >
      <StepLine steps={steps} index={index} />
      {day !== today && <EarlierDay day={day} today={today} onToday={onToday} />}
      <form
        noValidate
        onSubmit={press}
        // A key held down must not run through the steps.
        onKeyDown={(event) => event.repeat && event.key === 'Enter' && event.preventDefault()}
        className="flex flex-1 flex-col"
      >
        <Middle>
          <div key={step.id} className="flex animate-rise-in flex-col gap-4">
            {passed.length > 0 && <p>{passedWords(passed.map(({ title }) => title))}</p>}
            <h2
              ref={title}
              className="text-balance break-words font-extrabold text-display leading-[1.1]"
            >
              {step.title}
            </h2>
            <State state={state} />
            {amount && (
              <AmountField
                ref={amountField}
                amount={amount}
                value={value}
                wrong={wrong}
                onChange={(next) => {
                  setTyped({ id: step.id, value: next })
                  setWrong(false)
                }}
              />
            )}
          </div>
        </Middle>
        <div className={cx('flex flex-col gap-3', settling && 'pointer-events-none')}>
          <Button wide type="submit">
            {main}
          </Button>
          <div className="flex min-h-12 flex-wrap justify-between gap-2">
            {back ? <BackButton onClick={() => move(back)} /> : <span />}
            {state !== 'done' ? (
              <QuietButton
                onClick={() => move(() => (state === 'open' ? answer('skipped') : goOn()))}
              >
                Skip
              </QuietButton>
            ) : (
              !amount && <QuietButton onClick={() => answer('open')}>Not done</QuietButton>
            )}
          </div>
        </div>
      </form>
      <p role="status" className="sr-only">
        {`Step ${index + 1} of ${steps.length}: ${step.title}`}
      </p>
      <Way count={trail.length} onBack={back && (() => move(back))} />
    </RunFrame>
  )
}

/** True for a moment after a new step has come. The end counts as one, unless the run opened on it. */
function useSettling(step: string, first = step) {
  const [settled, setSettled] = useState(first)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(step), ONE_TAP)
    return () => clearTimeout(timer)
  }, [step])
  return settled !== step
}

function State({ state }: Pick<RoutineStep, 'state'>) {
  if (state === 'open') return null
  return (
    <p className="flex animate-fade-in items-center gap-2 font-bold">
      {state === 'done' && <TickMark done filled />}
      {state === 'done' ? 'Done' : 'Skipped'}
    </p>
  )
}

/** One entry in the history for each step passed, so the phone's back button goes through them. */
const Way = ({ count, onBack }: { count: number; onBack?: () => void }) =>
  Array.from({ length: count }, (_, place) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: they only differ by how many there are
    <WayBack key={place} onBack={onBack} />
  ))

function WayBack({ onBack }: { onBack?: () => void }) {
  useBackToClose(true, () => onBack?.())
  return null
}

const QUIET =
  'pressable flex min-h-12 items-center gap-2 rounded-md px-3 font-bold text-ink -outline-offset-3'

const QuietButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} className={QUIET}>
    {children}
  </button>
)

const BackButton = ({ onClick }: { onClick: () => void }) => (
  <QuietButton onClick={onClick}>
    <ArrowLeft aria-hidden className="size-5" strokeWidth={2.2} />
    Back
  </QuietButton>
)

function EarlierDay({ day, today, onToday }: Omit<StepsProps, 'details'>) {
  const name = day === addDays(today, -1) ? 'yesterday' : dayWords(day, { weekday: 'long' })
  return (
    <p className="flex flex-wrap items-center gap-x-2 pt-2">
      This is for {name}.
      <button
        type="button"
        onClick={onToday}
        className="pressable min-h-11 rounded-sm px-1 font-bold underline underline-offset-4"
      >
        Do today’s
      </button>
    </p>
  )
}

type EndingProps = {
  details: RoutineDetails
  area: Area
  /** The last step was answered just now. */
  fresh: boolean
  children: ReactNode
}

/** The whole screen fills with the area's colour, as a finished tile does. */
function Ending({ details: { routine, steps }, area, fresh, children }: EndingProps) {
  const leave = useLeave()
  const settling = useSettling('end', fresh ? '' : 'end')
  const heading = useRef<HTMLHeadingElement>(null)
  const any = steps.some(({ state }) => state === 'done')
  const all = steps.every(({ state }) => state === 'done')
  // The button that had the focus is gone.
  useEffect(() => {
    if (fresh) heading.current?.focus({ preventScroll: true })
  }, [fresh])
  return (
    <RunFrame
      title={routine.name}
      area={area}
      className={cx('bg-area-tint', any && '[--ink:var(--on-area)]')}
    >
      {any && (
        <span
          aria-hidden
          className={cx('fill -z-1 fixed inset-0 bg-area', fresh && 'animate-reward-fill')}
        />
      )}
      <Middle>
        <div className="flex flex-col gap-3">
          {any && (
            <Check
              aria-hidden
              className={cx('-ml-1 size-16', fresh && 'animate-reward-tick')}
              strokeWidth={2.8}
            />
          )}
          <h2
            ref={heading}
            tabIndex={-1}
            className="text-balance break-words font-extrabold text-display leading-[1.1] outline-none"
          >
            {all ? 'All done' : any ? 'Finished' : 'Skipped this time'}
          </h2>
          <p className="font-semibold">{runWords(steps)}</p>
        </div>
      </Middle>
      <div className={cx('flex flex-col gap-3', settling && 'pointer-events-none')}>
        <Button wide onClick={leave}>
          Done
        </Button>
        <div className="flex min-h-12">{children}</div>
      </div>
    </RunFrame>
  )
}

/** Every habit in it rests today, or nothing is left in it. */
function NoSteps({ details }: { details: RoutineDetails }) {
  const { edit, sheet } = useRoutineSheet()
  return (
    <RunFrame
      title={details.routine.name}
      area={areaOf(details.area).area}
      className="bg-area-tint"
    >
      <Middle>
        <h2 className="text-balance font-extrabold text-display leading-[1.1]">
          {details.allSteps.length > 0 ? 'Its habits rest today' : 'No steps yet'}
        </h2>
      </Middle>
      <Button wide icon={Pencil} onClick={() => edit(details)}>
        Edit routine
      </Button>
      {sheet}
    </RunFrame>
  )
}

/** An address without a routine: deleted, or never there. */
function Missing({ id }: { id: string }) {
  const data = useData()
  const { value: trashed } = useLive(
    async (d) => (await d.trash.list()).find((item) => item.table === 'routines' && item.id === id),
    [id],
  )
  return (
    <RunFrame title={trashed?.name ?? 'Routine not found'} className="bg-bg">
      <Middle>
        <p className="pb-6 text-muted">
          {trashed ? 'This routine is in the trash.' : 'It may have been deleted.'}
        </p>
        {trashed ? (
          <Button onClick={() => void data.trash.restore('routines', id).catch(showProblem)}>
            Restore routine
          </Button>
        ) : (
          <Link to="/routines" replace className={buttonClass()}>
            See your routines
          </Link>
        )}
      </Middle>
    </RunFrame>
  )
}
