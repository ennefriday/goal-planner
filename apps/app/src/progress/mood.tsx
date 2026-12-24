import { addDays, type Day, daysBetween, type Span } from '@goalwren/domain'
import { Skeleton } from '@goalwren/ui/components'
import { LiveBlock } from './block'
import { type BlockProps, nothingIn } from './blocks'
import { MoodCounts } from './mood-counts'
import { MoodDays } from './mood-days'

const daysOf = ({ start, end }: Span): Day[] =>
  Array.from({ length: daysBetween(start, end) + 1 }, (_, index) => addDays(start, index))

/** The faces of the evening check-ins. Days without one are gaps, and there is no average. */
export function MoodBlock({ span, today, weekStart }: BlockProps) {
  return (
    <LiveBlock
      title="Mood"
      counted="The face you chose in each evening check-in, and the days with one out of the days that have ended since your first."
      read={async (data) => ({ span, today, found: await data.progressWork.moods(span) })}
      deps={[span.start, span.unit, today]}
      wait={<Skeleton shape="tile" />}
      empty={({ found, ...shown }) =>
        !found?.days.length &&
        nothingIn(shown, 'Your evening check-in puts a face here for each day.')
      }
    >
      {({ found, ...shown }) => {
        if (!found) return null
        const moods = new Map(found.days.map(({ day, mood }) => [day, mood]))
        const { count, of } = found.checkedIn
        return (
          <div className="flex flex-col gap-4">
            {shown.span.unit === 'year' ? (
              <MoodCounts moods={moods} />
            ) : (
              <MoodDays
                key={shown.span.start}
                days={daysOf(shown.span)}
                moods={moods}
                today={shown.today}
                weekStart={weekStart}
              />
            )}
            <p className="text-muted">
              Checked in on{' '}
              <span className="font-semibold text-ink">
                {count} of {of}
              </span>{' '}
              {of === 1 ? 'day' : 'days'}
            </p>
          </div>
        )
      }}
    </LiveBlock>
  )
}
