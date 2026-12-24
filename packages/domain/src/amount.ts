const places = (value: number) => String(value).split('.')[1]?.length ?? 0

/** Adds two typed amounts exactly: 0.1 and 0.2 make 0.3, not 0.30000000000000004. */
export function addAmount(amount: number, more: number): number {
  return Number((amount + more).toFixed(Math.max(places(amount), places(more))))
}
