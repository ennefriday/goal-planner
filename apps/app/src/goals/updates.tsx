import type { GoalDetails } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { type Day, numberWords } from '@goalwren/domain'
import { IconButton, toast } from '@goalwren/ui/components'
import { X } from 'lucide-react'
import { useState } from 'react'
import { showProblem } from '../problem'
import { ShowAll } from './section'
import { dateWords, lookOf } from './words'

const FEW = 3

/** The numbers typed so far, newest first. A wrong one can be taken out. */
export function Updates({ details, today }: { details: GoalDetails; today: Day }) {
  const data = useData()
  const [all, setAll] = useState(false)
  const { goal, updates } = details
  if (updates.length === 0) return null

  const remove = async (id: string) => {
    try {
      await data.goals.removeUpdate(id)
      toast('Number removed', {
        onUndo: () => void data.goals.restoreUpdate(id).catch(showProblem),
      })
    } catch (error) {
      showProblem(error)
    }
  }

  return (
    <div>
      <ul aria-label="Past updates">
        {updates.slice(0, all ? undefined : FEW).map(({ id, value, day }) => {
          const words = `${numberWords(value)} ${goal.numberUnit ?? ''}`.trim()
          const date = dateWords(day, today)
          return (
            <li
              key={id}
              className="flex min-h-11 flex-wrap items-center gap-x-3 border-line not-first:border-t"
            >
              <span className="min-w-0 flex-1 basis-32 break-words font-semibold">{words}</span>
              <span className="text-label text-muted">{date}</span>
              {lookOf(goal) === 'open' && (
                <span className="-mr-2.5">
                  <IconButton
                    icon={X}
                    label={`Remove ${words}, ${date}`}
                    onClick={() => void remove(id)}
                  />
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {!all && updates.length > FEW && (
        <ShowAll count={updates.length} onClick={() => setAll(true)} />
      )}
    </div>
  )
}
