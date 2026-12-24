import type { Day, Span, WeekStart } from '@goalwren/domain'

/** What every block of Progress is given. It reads its own numbers. */
export type BlockProps = { span: Span; today: Day; weekStart: WeekStart }
