import { type Day, parseDay, type SpanUnit } from '@goalwren/domain'
import { createFileRoute } from '@tanstack/react-router'
import { ProgressPage } from '../progress/page'

export const Route = createFileRoute('/progress')({
  // The address keeps the time that was chosen, for coming back from a habit or goal. What makes no sense must be
  // undefined: if it were left out, the router would pass on the address as it was.
  validateSearch: ({ unit, on }): { unit?: SpanUnit | undefined; on?: Day | undefined } => ({
    unit: unit === 'week' || unit === 'month' || unit === 'year' ? unit : undefined,
    on: parseDay(on),
  }),
  component: ProgressPage,
})
