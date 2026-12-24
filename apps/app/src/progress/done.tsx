import type { DoneSummary } from '@goalwren/data'
import { numberWords, soFar } from '@goalwren/domain'
import { Roll, Skeleton } from '@goalwren/ui/components'
import { Bars } from './bars'
import { LiveBlock } from './block'
import { type BlockProps, nothingIn } from './blocks'

/** One large number, how it compares, and when it was done. */
export function DoneBlock({ span, today }: BlockProps) {
  return (
    <LiveBlock
      title="Done"
      counted="Each day a habit was done, each finished task, and each routine you completed that has steps of its own."
      read={(data) => data.progress.done(span)}
      deps={[span.start, span.unit, today]}
      wait={<Skeleton shape="tile" />}
      empty={(done) => done.total === 0 && nothingIn(done, 'What you finish shows up here.')}
    >
      {(done) => (
        <div className="flex max-w-2xl flex-col gap-3">
          <p>
            <span className="block font-extrabold text-display leading-[1.1]">
              <Roll>{numberWords(done.total)}</Roll>
            </span>
            {done.before !== null && (
              <span className="text-muted">
                <Roll>{compareWords(done)}</Roll>
              </span>
            )}
          </p>
          <Bars
            label="Done over time"
            unit={done.span.unit}
            bars={done.bars}
            today={done.today}
            words={(value) => `${numberWords(value)} done`}
          />
        </div>
      )}
    </LiveBlock>
  )
}

/** "6 more than at this point last week". It states a lower number plainly. */
function compareWords({ total, before, span, today }: DoneSummary): string {
  const than = total - (before ?? 0)
  const isNow = soFar(span, today)?.end === today && span.end > today
  const time = isNow ? `at this point last ${span.unit}` : `the ${span.unit} before`
  if (than === 0) return `As many as ${time}`
  return `${numberWords(Math.abs(than))} ${than > 0 ? 'more' : 'fewer'} than ${time}`
}
