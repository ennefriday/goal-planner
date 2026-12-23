/** A share as a whole percentage from 0 to 100. It says 100 only when nothing is left. */
export function wholePercent(share: number): number {
  if (share >= 1) return 100
  return Math.min(99, Math.round(Math.max(0, share) * 100))
}
