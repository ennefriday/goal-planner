import { useData } from '@goalwren/data/react'
import { areaFor, goalIdeas, goalTitle, welcomeStep } from '@goalwren/domain'
import { Ideas } from './ideas'
import { InArea, Sentence } from './sentence'
import { Step } from './step'
import type { StepProps } from './welcome'

/** "One day I'll…" */
export function GoalStep({ now, edit, move, save, problem }: StepProps) {
  const { welcome } = useData()
  const { areas, goal, habit } = now
  const area = areaFor(goal.area, areas)
  const next = welcomeStep('goal', 1, habit.id !== null)
  const hasWords = goalTitle(goal.words) !== ''
  return (
    <Step
      question="One day I’ll…"
      aside={
        <InArea
          areas={areas}
          value={area}
          onChange={(given) => edit({ goal: { words: goal.words, area: given } })}
        />
      }
      onNext={hasWords ? () => save(() => welcome.saveGoal(goal.words, area, next)) : null}
      onBack={() => move(-1)}
      // With the words gone, a goal made earlier goes too.
      onSkip={() => (!hasWords && goal.id ? save(() => welcome.saveGoal('', null, next)) : move(1))}
    >
      <Sentence
        value={goal.words}
        onChange={(words) => edit({ goal: { words, area: words ? area : null } })}
        placeholder="Finish the sentence"
        area={area}
        error={problem}
      />
      <Ideas
        ideas={goalIdeas(areas)}
        words={goal.words}
        onPick={(idea) =>
          edit({ goal: { words: idea?.words ?? '', area: idea ? idea.area : null } })
        }
      />
    </Step>
  )
}
