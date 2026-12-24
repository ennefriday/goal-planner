import type { TimelineDay } from '@goalwren/data'
import type { Day } from '@goalwren/domain'
import { LineChart } from './line-chart'
import { Section } from './section'

/** Saved daily progress as a line, once there are two days. */
export function ProgressLine({ days, today }: { days: TimelineDay[]; today: Day }) {
  if (days.length < 2) return null
  return (
    <Section title="Over time">
      <LineChart days={days} today={today} label="Progress by day" />
    </Section>
  )
}
