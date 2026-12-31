/** The time of every word, from sound/voice.py. */
const { words } = (await (await fetch('/vo/voice.json')).json()) as {
  words: { text: string; start: number; end: number }[]
}

/** When a word starts. `nth` counts the same word again. */
export function on(text: string, nth = 0): number {
  const found = words.filter((word) => word.text.replace(/["“”.,?…]/g, '') === text)[nth]
  if (!found) throw new Error(`The voice doesn't say "${text}" ${nth + 1} times`)
  return found.start
}
/** The starts of the words from `from` up to and with `to`. */
export const starts = (from: number, count: number) =>
  words.slice(from, from + count).map(({ start }) => start)
