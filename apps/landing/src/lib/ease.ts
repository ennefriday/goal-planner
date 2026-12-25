export const clamp = (value: number) => Math.min(1, Math.max(0, value))

/** Slow at both ends. */
export function ease(value: number): number {
  const t = clamp(value)
  return t * t * t * (t * (t * 6 - 15) + 10)
}
