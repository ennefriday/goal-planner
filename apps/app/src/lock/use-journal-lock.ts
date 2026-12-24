/**
 * Whether what the journal holds must stay hidden now. Everything that shows its text outside the Journal screen
 * asks this first.
 */
export function useJournalLock(): { locked: boolean } {
  return { locked: false }
}
