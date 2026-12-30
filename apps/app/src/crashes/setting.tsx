import type { ReportChoice } from '@goalwren/domain'
import { SegmentedControl } from '@goalwren/ui/components'
import { SubHeading } from '../settings/sub-heading'
import { choose, reportsCrashes, useReportChoice } from './book'

const CHOICES: { value: ReportChoice; label: string }[] = [
  { value: 'ask', label: 'Ask me' },
  { value: 'always', label: 'Always' },
  { value: 'never', label: 'Never' },
]

export function CrashReports() {
  const choice = useReportChoice()
  if (!reportsCrashes) return null
  return (
    <section aria-labelledby="crash-title" className="flex flex-col gap-3 pt-2 pb-1">
      <SubHeading id="crash-title">Crash reports</SubHeading>
      <SegmentedControl
        label="Send crash reports"
        hideLabel
        options={CHOICES}
        value={choice}
        onChange={choose}
      />
      <p className="text-pretty text-label text-muted">
        What broke, where in the code, the version and the kind of device. Never what you wrote.
      </p>
    </section>
  )
}
