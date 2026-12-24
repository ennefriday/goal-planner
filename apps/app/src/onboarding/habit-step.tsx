import { useData, useLive } from '@goalwren/data/react'
import {
  areaFor,
  habitIdeas,
  scheduleWords,
  TIMES_OF_DAY,
  type TimeOfDay,
  welcomeStep,
} from '@goalwren/domain'
import { Chips, Roll } from '@goalwren/ui/components'
import { Flag } from 'lucide-react'
import { useState } from 'react'
import { Ideas } from './ideas'
import { InArea, Sentence } from './sentence'
import { Step } from './step'
import type { StepProps } from './welcome'

const WHEN: { value: TimeOfDay; label: string }[] = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
  { value: 'any', label: 'Any time' },
]

function whenWords(when: TimeOfDay): string {
  const time = TIMES_OF_DAY[when]
  return time ? scheduleWords({ type: 'daily' }, { times: [time] }) : 'Every day, whenever it suits'
}

/** "What small thing gets you there?" */
export function HabitStep({ now, edit, move, save, problem }: StepProps) {
  const { welcome } = useData()
  const { areas, goal, habit } = now
  const { words, when } = habit
  const { value: linked } = useLive(
    async (data) => (goal.id ? data.goals.get(goal.id) : null),
    [goal.id],
  )
  /** A time the user chose stays, whichever example is tapped after it. */
  const [timed, setTimed] = useState(habit.id !== null)
  const area = goal.id ? goal.area : areaFor(habit.area, areas)
  const steps = {
    withHabit: welcomeStep('habit', 1, true),
    without: welcomeStep('habit', 1, false),
  }
  const hasWords = words.trim() !== ''
  return (
    <Step
      question="What small thing gets you there?"
      aside={
        !goal.id && (
          <InArea
            areas={areas}
            value={area}
            onChange={(given) => edit({ habit: { words, when, area: given } })}
          />
        )
      }
      onNext={hasWords ? () => save(() => welcome.saveHabit({ words, area, when }, steps)) : null}
      onBack={() => move(-1)}
      onSkip={() =>
        !hasWords && habit.id
          ? save(() => welcome.saveHabit({ words: '', area, when }, steps))
          : move(1)
      }
    >
      {linked && (
        <p className="-mt-2 flex gap-2 font-semibold text-muted">
          <Flag aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={2.2} />
          <span dir="auto" className="line-clamp-2 min-w-0 break-words">
            {linked.goal.title}
          </span>
        </p>
      )}
      <Sentence
        value={words}
        onChange={(typed) => edit({ habit: { when, words: typed, area: typed ? area : null } })}
        placeholder="Two minutes is enough"
        area={area}
        error={problem}
      />
      <Ideas
        ideas={habitIdeas(areas, goal.id ? goal : null)}
        words={words}
        onPick={(idea) =>
          edit({
            habit: {
              words: idea?.words ?? '',
              area: idea?.area ?? null,
              when: idea && !timed ? idea.when : when,
            },
          })
        }
      />
      <div className="flex flex-col gap-2">
        <Chips
          label="When?"
          columns
          options={WHEN}
          value={when}
          onChange={(chosen) => {
            setTimed(true)
            edit({ habit: { words, area: habit.area, when: chosen } })
          }}
        />
        <p role="status" className="text-label text-muted">
          <Roll>{whenWords(when)}</Roll>
        </p>
      </div>
    </Step>
  )
}
