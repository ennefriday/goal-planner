import type { CalendarDay } from '@goalwren/data'
import { MOODS } from '@goalwren/domain'
import { MoodFace } from '../check-in/moods'
import { useJournalLock, useKeepPrivate } from '../lock/use-journal-lock'

/** The mood of the evening check-in, as its face and its word. */
export const Feeling = ({ mood }: { mood: number }) => (
  <span className="inline-flex items-center gap-1 font-semibold text-ink">
    <MoodFace mood={mood} className="size-5" />
    <span className="sr-only">Mood: </span>
    <span className="first-letter:uppercase">{MOODS[mood - 1]}</span>
  </span>
)

/** What was written in the evening. It belongs to the journal, so it stays hidden while that is locked. */
export function FeltWords({ checkIn }: { checkIn: NonNullable<CalendarDay['checkIn']> }) {
  const { locked } = useJournalLock()
  const lines = [
    { label: 'One win', text: checkIn.win },
    { label: 'To do better', text: checkIn.improve },
  ].filter(({ text }) => text?.trim())
  const showing = !locked && lines.length > 0
  useKeepPrivate(showing)
  if (!showing) return null
  return (
    <dl
      data-private
      data-glide="felt"
      className="mt-6 flex flex-col gap-3 rounded-lg bg-surface p-pad-md"
    >
      {lines.map(({ label, text }) => (
        <div key={label}>
          <dt className="font-semibold text-label text-muted">{label}</dt>
          <dd className="whitespace-pre-line break-words">{text}</dd>
        </div>
      ))}
    </dl>
  )
}
