import type { RoutineDetails, RoutineStep } from '@goalwren/data'
import { addDays, amountWords, type Day, dayWords, parseNumber, passedOver } from '@goalwren/domain'
import { Button, cx, TickMark } from '@goalwren/ui/components'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { areaOf } from '../habits/area'
import { AmountField } from './amount-field'
import { Ending } from './ending'
import { RunFrame } from './run-frame'
import { BackButton, Middle, QuietButton, useSettling, Way } from './run-parts'
import { StepLine } from './step-line'
import { useRun } from './use-run'
import { passedWords } from './words'

type StepsProps = { details: RoutineDetails; day: Day; today: Day; onToday: () => void }

/** The run itself: one step in large type, and what to do with it. */
export function Steps({ details, day, today, onToday }: StepsProps) {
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

function State({ state }: Pick<RoutineStep, 'state'>) {
  if (state === 'open') return null
  return (
    <p className="flex animate-fade-in items-center gap-2 font-bold">
      {state === 'done' && <TickMark done filled />}
      {state === 'done' ? 'Done' : 'Skipped'}
    </p>
  )
}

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
