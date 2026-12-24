import type { EntryWithTags, Marked } from '@goalwren/data'
import { MOODS } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { Copy, Flag } from 'lucide-react'
import type { ReactNode } from 'react'
import { MoodFace } from '../check-in/moods'
import { Marks } from '../search/result'

type EntryCardProps = {
  item: EntryWithTags
  /** The title and a piece of the text with the words that were searched for marked in them. */
  marks?: Marked[] | null
  extract?: Marked[] | null
  /** Said first, where the list isn't sorted by day. */
  day?: string
}

/** One entry in a list: its first lines and what is known about it. */
export function EntryCard({ item, marks, extract, day }: EntryCardProps) {
  const { entry, tags, goal, hasOtherVersion } = item
  const { id, title, plainText, mood, kind } = entry
  const text = plainText?.trim()
  const about = kind === 'reflection' || tags.length > 0 || goal || hasOtherVersion
  return (
    <Link
      to="/journal/$id"
      params={{ id }}
      className="pressable flex gap-3 rounded-lg bg-surface p-pad-md"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {day && <p className="font-semibold text-label text-muted">{day}</p>}
        {title && (
          <p className="line-clamp-2 break-words font-bold">
            {marks ? <Marks parts={marks} /> : title}
          </p>
        )}
        {text && (
          <p
            className={cx(
              'whitespace-pre-line break-words',
              title ? 'line-clamp-2 text-muted' : 'line-clamp-3',
            )}
          >
            {extract ? <Marks parts={extract} /> : firstLines(text, title ? ' ' : '\n')}
          </p>
        )}
        {about && (
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 pt-1 font-semibold text-label">
            {hasOtherVersion && (
              <Label>
                <Copy aria-hidden className="size-3.5 shrink-0" strokeWidth={2.4} />
                Two versions
              </Label>
            )}
            {kind === 'reflection' && <Label>Reflection</Label>}
            {tags.map((tag) => (
              <Label key={tag.id}>{tag.name}</Label>
            ))}
            {goal && (
              <Label>
                <Flag aria-hidden className="size-3.5 shrink-0" strokeWidth={2.4} />
                <span className="sr-only">Goal: </span>
                {goal}
              </Label>
            )}
          </p>
        )}
      </div>
      {mood !== null && (
        <span>
          <MoodFace mood={mood} className="size-6" />
          <span className="sr-only">Mood: {MOODS[mood - 1]}</span>
        </span>
      )}
    </Link>
  )
}

const Label = ({ children }: { children: ReactNode }) => (
  <span className="flex min-w-0 max-w-full items-center gap-1 rounded-sm bg-bg px-2 py-1">
    <span className="flex min-w-0 items-center gap-1 break-words">{children}</span>
  </span>
)

/** Enough to fill the lines that show. A long entry would otherwise be laid out in full for each card. */
const firstLines = (text: string, between: string) => text.slice(0, 400).replace(/\n+/g, between)
