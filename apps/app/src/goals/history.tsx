import { useLive } from '@goalwren/data/react'
import type { Day } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { useState } from 'react'
import { historyWords } from './history-words'
import { Section, ShowAll } from './section'
import { dateWords } from './words'

const FEW = 4

/** What happened to the goal and everything under it, newest first. */
export function History({ goalId, today }: { goalId: string; today: Day }) {
  const { value: lines = [] } = useLive((data) => data.activity.list({ goalId }), [goalId])
  const [all, setAll] = useState(false)
  if (lines.length === 0) return null
  const shown = all ? lines : lines.slice(0, FEW)
  return (
    <Section title="History">
      <ul className="flex flex-col gap-1.5 pb-2">
        {shown.map((line, index) => (
          <li key={line.id} className="flex flex-wrap gap-x-4">
            <span className="w-24 shrink-0 text-muted">
              {/* Several things on one day share its date. */}
              <span className={cx(shown[index - 1]?.day === line.day && 'sr-only')}>
                {dateWords(line.day, today)}
              </span>
            </span>
            <span className="min-w-0 flex-1 basis-40 break-words">{historyWords(line)}</span>
          </li>
        ))}
      </ul>
      {!all && lines.length > FEW && <ShowAll count={lines.length} onClick={() => setAll(true)} />}
    </Section>
  )
}
