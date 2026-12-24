import type { GoalSummary, HabitDetails } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import { type Day, scheduleWords } from '@goalwren/domain'
import { Button, cx, FieldError } from '@goalwren/ui/components'
import { Check } from 'lucide-react'
import { type CSSProperties, useEffect, useRef } from 'react'
import { EarnedOn } from '../badges/earned-on'
import { areaOf } from '../habits/area'
import { useKept } from '../kept'
import { BackButton, useSettling } from '../routines/run-parts'
import { Remind } from './remind'
import type { StepProps } from './welcome'

/** "That's day one." The screen fills with the colour of what was done. */
export function EndStep(props: StepProps) {
  const today = useToday()
  const { goal, habit } = props.now
  const { value } = useLive(
    async (data) => ({
      goal: goal.id ? await data.goals.get(goal.id) : null,
      habit: habit.id ? await data.habits.get(habit.id) : null,
    }),
    [goal.id, habit.id],
  )
  const made = useKept(value)
  return made && today ? <End {...props} {...made} today={today} /> : null
}

type EndProps = StepProps & { goal: GoalSummary | null; habit: HabitDetails | null; today: Day }

function End({ now, move, leave, from, problem, goal, habit, today }: EndProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  const settling = useSettling('end', '')
  const done = habit?.logs.some((log) => log.done && log.day === today) ?? false
  const area = habit
    ? areaOf(habit.area).area
    : goal
      ? areaOf(goal.area).area
      : (now.areas[0] ?? null)
  const time = habit?.times[0]?.time
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  return (
    <div
      data-area={area ?? undefined}
      className={cx(
        'fixed inset-0 isolate overflow-y-auto overscroll-contain text-ink',
        area ? 'bg-area-tint' : 'bg-bg',
        done && '[--ink:var(--on-area)] [--on-primary:var(--area)] [--primary:var(--on-area)]',
      )}
    >
      <title>{`${habit ? 'That’s day one' : 'You’re in'} · Goalwren`}</title>
      {done && from && (
        <span
          aria-hidden
          className="flood -z-1"
          style={{ '--x': `${from.x}px`, '--y': `${from.y}px` } as CSSProperties}
        />
      )}
      {done && (
        <span aria-hidden className={cx('fill -z-1 fixed inset-0 bg-area', from && 'flooded')} />
      )}
      <div className="mx-auto flex min-h-full w-full max-w-[44rem] flex-col px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] desk:py-10">
        <div className="welcome-end flex flex-1 flex-col justify-center gap-7 py-8">
          {done && <Check aria-hidden className="-mb-3 -ml-1 size-20" strokeWidth={3} />}
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-balance break-words font-extrabold text-display leading-[1.1] outline-none"
          >
            {habit ? 'That’s day one.' : 'You’re in.'}
          </h1>
          {goal || habit ? (
            <dl className="flex flex-col gap-5">
              {goal && <Made when="One day">{goal.goal.title}</Made>}
              {habit && (
                <Made
                  when={scheduleWords(habit.schedule, { times: time ? [time] : [] })}
                  done={done}
                >
                  {habit.habit.name}
                </Made>
              )}
            </dl>
          ) : (
            <p className="font-semibold">Add your first thing whenever you like.</p>
          )}
          <EarnedOn day={today} />
        </div>
        <div className={cx('flex flex-col gap-3', settling && 'pointer-events-none')}>
          {problem && <FieldError>{problem}</FieldError>}
          {time && <Remind time={time} />}
          <Button wide onClick={() => leave('today')}>
            Open today
          </Button>
          <div className="-mx-3 flex min-h-12">
            <BackButton onClick={() => move(-1)} />
          </div>
        </div>
      </div>
    </div>
  )
}

/** Something this person now has, under when it is for. */
const Made = ({ when, done, children }: { when: string; done?: boolean; children: string }) => (
  <div className="flex flex-col gap-1">
    <dt className="font-semibold text-label">{done ? `${when}, done today` : when}</dt>
    <dd dir="auto" className="line-clamp-4 break-words font-bold text-heading leading-tight">
      {children}
    </dd>
  </div>
)
