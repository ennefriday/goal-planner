export interface Part {
  text: string
  /** The number that was here before, if this one has changed. */
  from?: string
  /** Did it grow? Then the new number comes from below. */
  up?: boolean
}

const NUMBER = /(\d(?:[\d.,\u00a0\u202f’]*\d)?)/
const amountIn = (number: string) => Number(number.replace(/[^\d]/g, ''))

/** Splits words into numbers and what is between them, and finds the numbers that changed. */
export function rollParts(before: string, now: string): Part[] {
  const old = before.split(NUMBER)
  const parts = now.split(NUMBER)
  // Every second part is a number. With more or fewer of them than before, nobody can say which became which.
  const same = old.length === parts.length
  return parts.flatMap((text, index) => {
    if (!text) return []
    const from = old[index] ?? ''
    if (!same || index % 2 === 0 || from === text) return [{ text }]
    return [{ text, from, up: amountIn(text) > amountIn(from) }]
  })
}
