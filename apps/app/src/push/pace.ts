/** How soon the next list goes to the server, on an iPhone, which has nothing but that list. */
const SOON = 3000
const MINUTE = 60_000
const HOUR = 60 * MINUTE
/** The server takes 60 lists an hour from an account, and someone may have two iPhones. */
const QUICK = 15
const SLOWER = 2 * MINUTE

/** The saves that still count. */
export const lately = (saves: readonly number[], now: number): number[] =>
  saves.filter((at) => at <= now && now - at < HOUR)

/** A few seconds after the last change, and slower after many, at most 45 an hour. */
export function waitToSave(saves: readonly number[], now: number): number {
  const recent = lately(saves, now)
  if (recent.length < QUICK) return SOON
  return Math.max(SOON, (recent.at(-1) ?? now) + SLOWER - now)
}
