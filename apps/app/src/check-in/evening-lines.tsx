import type { DayPlan } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { TextArea } from '@goalwren/ui/components'
import { useState } from 'react'
import { showProblem } from '../problem'
import { useTyping } from '../tasks/typing'

/** What storage takes. */
const MOST = 2000

type EveningLinesProps = Pick<DayPlan, 'day' | 'checkIn'> & { locked: boolean }

/** The two optional lines of the evening. They save themselves. */
export function EveningLines({ day, checkIn, locked }: EveningLinesProps) {
  // What was there when it opened belongs to the locked journal. What is typed now is the user's own.
  const [sealed] = useState(locked && Boolean(checkIn?.win || checkIn?.improve))
  if (sealed) {
    return (
      <p className="text-label text-muted">
        Your win and the line for tomorrow are locked with your journal.
      </p>
    )
  }
  return (
    <>
      <Line day={day} name="win" label="One win" stored={checkIn?.win ?? ''} />
      <Line
        day={day}
        name="improve"
        label="One thing to do better tomorrow"
        stored={checkIn?.improve ?? ''}
      />
    </>
  )
}

type LineProps = { day: string; name: 'win' | 'improve'; label: string; stored: string }

function Line({ day, name, label, stored }: LineProps) {
  const data = useData()
  const { text, onChange, saveNow } = useTyping(stored, (typed) => {
    data.checkIns.saveEvening({ [name]: typed }, day).catch(showProblem)
  })
  return (
    <TextArea
      label={label}
      rows={1}
      maxLength={MOST}
      value={text}
      onChange={(event) => onChange(event.target.value)}
      onBlur={saveNow}
    />
  )
}
