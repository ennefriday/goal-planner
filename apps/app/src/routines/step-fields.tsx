import { Button, cx, FieldError, iconButtonClass, toast } from '@goalwren/ui/components'
import { Plus, Repeat, X } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { afterPress } from '../after-press'
import { GripButton, Movers } from '../tasks/move-buttons'
import { SortableList } from '../tasks/sortable-list'
import { type FormStep, newStep, type RoutineForm } from './form'
import { HabitPicker } from './habit-picker'

const idOf = ({ key }: FormStep) => key
const nameOf = ({ title }: FormStep) => title || 'Step'

type StepFieldsProps = {
  form: RoutineForm
  change: (work: (form: RoutineForm) => RoutineForm) => void
  error?: string
}

/** The steps of a routine: typed one after another, picked from the habits, renamed and put in order. */
export function StepFields({ form: { steps, typed }, change, error }: StepFieldsProps) {
  const field = useRef<HTMLInputElement>(null)
  /** The step that shows buttons for up and down. */
  const [moving, setMoving] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const setSteps = (work: (steps: FormStep[]) => FormStep[]) =>
    change((form) => ({ ...form, steps: work(form.steps) }))

  const add = () => {
    if (!typed.trim()) return
    change((form) => ({ ...form, typed: '', steps: [...form.steps, newStep(typed)] }))
  }
  const leave = useEffectEvent(add)

  // The line for the next step stays in view above the keyboard.
  const count = steps.length
  useEffect(() => {
    if (count > 0 && document.activeElement === field.current) {
      field.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [count])

  const remove = (step: FormStep) => {
    const at = steps.indexOf(step)
    setSteps((all) => all.filter(({ key }) => key !== step.key))
    toast(`${nameOf(step)} removed`, {
      onUndo: () => setSteps((all) => all.toSpliced(at, 0, step)),
    })
  }

  return (
    <fieldset data-glide-scope className="relative min-w-0 pb-5">
      <legend className="pb-1 font-semibold text-label">Steps</legend>
      <SortableList
        label="Steps"
        items={steps}
        idOf={idOf}
        nameOf={nameOf}
        liftBy="grip"
        onMove={async (_, keys) =>
          setSteps((all) => all.toSorted((a, b) => keys.indexOf(a.key) - keys.indexOf(b.key)))
        }
      >
        {({ item: step, index, count: total, move, grip }) => {
          const named = { id: step.key, title: nameOf(step) }
          return (
            <div className="flex items-start gap-2">
              <span
                aria-hidden
                className="min-w-6 shrink-0 py-3 text-center font-semibold text-label text-muted"
              >
                {index + 1}
              </span>
              {step.habitId ? (
                <p className="flex min-w-0 flex-1 items-start gap-2 px-1 py-2.5">
                  <span className="min-w-0 break-words">{step.title}</span>
                  <Repeat
                    role="img"
                    aria-label="Habit"
                    className="mt-1 size-4 shrink-0 text-muted"
                    strokeWidth={2.2}
                  />
                </p>
              ) : (
                <textarea
                  aria-label={`Step ${index + 1}`}
                  rows={1}
                  maxLength={200}
                  value={step.title}
                  onChange={(event) => {
                    const title = event.target.value.replaceAll('\n', ' ')
                    setSteps((all) => all.with(index, { ...step, title }))
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                      event.preventDefault()
                      field.current?.focus()
                    }
                    if (event.key === 'Backspace' && step.title === '') {
                      event.preventDefault()
                      setSteps((all) => all.toSpliced(index, 1))
                      field.current?.focus()
                    }
                  }}
                  className="field-sizing-content min-h-11 min-w-0 flex-1 resize-none rounded-sm bg-transparent px-1 py-2.5 caret-ink"
                />
              )}
              <div className="-mr-3 flex shrink-0">
                {moving === step.key ? (
                  <Movers
                    item={named}
                    isFirst={index === 0}
                    isLast={index === total - 1}
                    move={move}
                    onLeave={() => setMoving(null)}
                  />
                ) : (
                  <>
                    {total > 1 && (
                      <GripButton
                        item={named}
                        grip={grip}
                        move={move}
                        onOpen={() => setMoving(step.key)}
                      />
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${named.title}`}
                      title="Remove"
                      onClick={() => {
                        remove(step)
                        // The button that had the focus is gone.
                        field.current?.focus({ preventScroll: true })
                      }}
                      className={cx(iconButtonClass, 'text-muted!')}
                    >
                      <X aria-hidden className="size-5" strokeWidth={2} />
                    </button>
                  </>
                )}
              </div>
            </div>
          )
        }}
      </SortableList>
      <div
        data-glide="add"
        className={cx('flex items-center gap-2', steps.length > 0 && 'border-line border-t')}
      >
        <Plus aria-hidden className="mx-0.5 size-5 shrink-0 text-muted" strokeWidth={2.2} />
        <input
          ref={field}
          aria-label="Add a step"
          aria-invalid={error ? true : undefined}
          placeholder="Add a step"
          autoComplete="off"
          enterKeyHint="enter"
          maxLength={200}
          value={typed}
          onChange={(event) => {
            const text = event.target.value
            change((form) => ({ ...form, typed: text }))
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            // The form around it must not be sent.
            event.preventDefault()
            add()
          }}
          onBlur={() => afterPress(() => leave())}
          className="min-h-12 min-w-0 flex-1 rounded-sm bg-transparent px-1 caret-ink placeholder:text-muted placeholder:opacity-100"
        />
      </div>
      <div className="flex flex-col items-start gap-3 pt-2">
        {error && <FieldError>{error}</FieldError>}
        <Button variant="quiet" icon={Repeat} onClick={() => setPicking(true)}>
          Choose habits
        </Button>
      </div>
      <HabitPicker
        open={picking}
        onClose={() => setPicking(false)}
        chosen={steps.flatMap(({ habitId }) => habitId ?? [])}
        onChoose={(habit, on) =>
          setSteps((all) =>
            on
              ? [...all, newStep(habit.title, habit.id)]
              : all.filter(({ habitId }) => habitId !== habit.id),
          )
        }
      />
    </fieldset>
  )
}
