import type { GoalIdea } from '@goalwren/domain'
import { useId } from 'react'
import { Pick } from './pick'

type IdeasProps<T extends GoalIdea> = {
  ideas: readonly T[]
  /** What is in the field now. */
  words: string
  onPick: (idea: T | null) => void
}

/** Three examples. A tap puts one in the field, where it can be changed. Another tap takes it out. */
export function Ideas<T extends GoalIdea>({ ideas, words, onPick }: IdeasProps<T>) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2.5">
      <p id={id} className="font-semibold text-label text-muted">
        Or take one and change it
      </p>
      <ul aria-labelledby={id} className="flex flex-col gap-2">
        {ideas.map((idea) => {
          const chosen = idea.words === words.trim()
          return (
            <li key={idea.words}>
              <Pick area={idea.area} chosen={chosen} onPick={() => onPick(chosen ? null : idea)}>
                {idea.words}
              </Pick>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
