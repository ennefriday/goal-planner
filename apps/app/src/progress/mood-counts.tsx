import { type Day, MOODS, numberWords } from '@goalwren/domain'
import { MoodFace } from '../check-in/moods'
import './mood.css'

/** How often each face was chosen, the best on top. For a year, where single days are too small to read. */
export function MoodCounts({ moods }: { moods: ReadonlyMap<Day, number> }) {
  const counts = MOODS.map((word, index) => ({
    word,
    mood: index + 1,
    count: [...moods.values()].filter((mood) => mood === index + 1).length,
  })).reverse()
  const most = Math.max(1, ...counts.map(({ count }) => count))
  return (
    <ul aria-label="How often each mood was chosen" className="flex max-w-xl flex-col gap-1">
      {counts.map(({ word, mood, count }) => (
        <li key={word} className="flex min-h-11 items-center gap-3">
          <MoodFace mood={mood} className="size-7" />
          <span className="min-w-0 flex-1">
            <span className="flex justify-between gap-3">
              <span className="font-semibold first-letter:uppercase">{word}</span>
              <span className="font-bold">
                {numberWords(count)}
                <span className="sr-only">{count === 1 ? ' day' : ' days'}</span>
              </span>
            </span>
            <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-full bg-surface">
              <span
                className="mood-bar fill block h-full rounded-full bg-ink"
                style={{ width: `${(count / most) * 100}%` }}
              />
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}
