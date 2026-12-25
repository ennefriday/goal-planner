import { addedEntries } from '@goalwren/ui/components'
import { useState } from 'react'

/* The words stay with a step of the browser's history, so Back finds them again. They are not kept anywhere else. */

/** Called on the prototype because the router patches replaceState, and it would load the screen again. */
const rewrite = (state: object) => History.prototype.replaceState.call(history, state, '')

/** For a search that is a screen of its own, as the journal's. */
export function useWords() {
  const [words, setWords] = useState<string>(() => history.state?.searchText ?? '')
  const keep = (next: string) => {
    setWords(next)
    rewrite({ ...history.state, searchText: next })
  }
  return [words, keep] as const
}

const SEARCH = 'goalwrenSearch'

/** The words of the search that lies over the screen, if this step of the history is its own. */
export const keptSearch = (): string | undefined =>
  addedEntries() === 1 ? history.state?.[SEARCH] : undefined

export function keepSearch(words: string) {
  // Before the step is added, this would mark the screen underneath.
  if (addedEntries() > 0) rewrite({ ...history.state, [SEARCH]: words })
}

/** For a way out after which Back must not bring the search again. */
export function forgetSearch() {
  const { [SEARCH]: _, ...rest } = history.state ?? {}
  rewrite(rest)
}

export const countWords = (count: number) =>
  count === 0
    ? 'Nothing found. Try fewer or shorter words.'
    : count === 1
      ? '1 result'
      : `${count} results`
