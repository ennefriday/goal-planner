import { useLive } from '@goalwren/data/react'
import { type Day, MOODS } from '@goalwren/domain'
import { useJournalLock } from '../lock/use-journal-lock'
import { MoodFace } from './moods'

/** What the evening check-in of a day says. Nothing when there was none, or while the journal is locked. */
export function CheckInLine({ day }: { day: Day }) {
  const { value } = useLive((data) => data.checkIns.get(day), [day])
  const { locked } = useJournalLock()
  if (!value?.mood || locked) return null
  const { mood, win, improve } = value
  return (
    <div className="flex gap-3">
      <MoodFace mood={mood} className="size-6" />
      <div className="min-w-0">
        <p className="font-semibold">
          <span className="sr-only">Mood: </span>
          <span className="inline-block first-letter:uppercase">{MOODS[mood - 1]}</span>
        </p>
        {(win || improve) && (
          <dl className="mt-1 max-w-[70ch] text-label">
            {win && <Said name="Win">{win}</Said>}
            {improve && <Said name="Do better">{improve}</Said>}
          </dl>
        )}
      </div>
    </div>
  )
}

const Said = ({ name, children }: { name: string; children: string }) => (
  <div className="whitespace-pre-line break-words not-first:mt-1">
    <dt className="mr-1.5 inline font-semibold">{name}</dt>
    <dd className="inline text-muted">{children}</dd>
  </div>
)
