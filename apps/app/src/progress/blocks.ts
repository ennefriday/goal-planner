import type { Day, Span, WeekStart } from '@goalwren/domain'

/** What every block of Progress is given. It reads its own numbers. */
export type BlockProps = { span: Span; today: Day; weekStart: WeekStart }

/** For a block with nothing in it: what will fill it, or that a time that has passed holds nothing. */
export const nothingIn = ({ span, today }: Pick<BlockProps, 'span' | 'today'>, fills: string) =>
  span.end < today ? 'Nothing from this time.' : fills
