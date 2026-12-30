import type { DayPlan } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { TextArea } from '@goalwren/ui/components'
import { useKeepPrivate } from '../lock/use-journal-lock'
import { showProblem } from '../problem'
import { useTyping } from '../tasks/typing'

/** What storage takes. */
const MOST = 2000

/** The two optional lines of the evening. They save themselves. */
export function EveningLines({ day, checkIn }: Pick<DayPlan, 'day' | 'checkIn'>) {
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
  const hasWords = text.trim() !== ''
  useKeepPrivate(hasWords)
  return (
    <div data-private={hasWords || undefined}>
      <TextArea
        label={label}
        rows={1}
        maxLength={MOST}
        value={text}
        onChange={(event) => onChange(event.target.value)}
        onBlur={saveNow}
      />
    </div>
  )
}
