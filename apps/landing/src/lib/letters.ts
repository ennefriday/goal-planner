import type { Area } from '@goalwren/ui/areas'

/** Letters made of tiles. Each row is a line of dots, from the top of a capital to the line it stands on. */
const LETTERS = {
  G: '01111 10000 10000 10011 10001 10001 01110',
  o: '0000 0000 0110 1001 1001 1001 0110',
  a: '0000 0000 0111 1001 1001 1001 0111',
  l: '1 1 1 1 1 1 1',
  w: '00000 00000 10001 10001 10101 10101 01010',
  r: '000 000 101 110 100 100 100',
  e: '0000 0000 0110 1001 1111 1000 0111',
  n: '0000 0000 1110 1001 1001 1001 1001',
  '4': '00010 00110 01010 10010 11111 00010 00010',
  '0': '01110 10001 10001 10001 10001 10001 01110',
}

export type Word = [keyof typeof LETTERS, Area][]

/** The name. With 41 by 9 tiles and no corners, there are 365. */
export const NAME: Word = [
  ['G', 'health'],
  ['o', 'education'],
  ['a', 'financial'],
  ['l', 'career'],
  ['w', 'relationships'],
  ['r', 'education'],
  ['e', 'personal'],
  ['n', 'health'],
]

export const LOST: Word = [
  ['4', 'health'],
  ['0', 'education'],
  ['4', 'mental'],
]

const OTHERS: Area[] = [
  'mental',
  'financial',
  'education',
  'health',
  'relationships',
  'spiritual',
  'personal',
  'career',
]

export interface Tile {
  area: Area
  /** Part of a letter, empty, or one of the four corners that are left out. */
  kind: 'ink' | 'blank' | 'corner'
}

/** A word in the middle of `columns` tiles, with one free row above and below. */
export function tilesOf(word: Word, columns: number): Tile[] {
  const letters = word.map(([letter, area]) => ({ area, lines: LETTERS[letter].split(' ') }))
  const wide = letters.reduce((sum, { lines }) => sum + (lines[0]?.length ?? 0) + 1, -1)
  const height = 9
  const ink = new Map<number, Area>()
  let left = Math.floor((columns - wide) / 2)
  for (const { area, lines } of letters) {
    for (const [row, line] of lines.entries())
      for (const [column, dot] of [...line].entries())
        if (dot === '1') ink.set((row + 1) * columns + left + column, area)
    left += (lines[0]?.length ?? 0) + 1
  }
  return Array.from({ length: columns * height }, (_, i) => {
    const c = i % columns
    const r = Math.floor(i / columns)
    const corner = (c === 0 || c === columns - 1) && (r === 0 || r === height - 1)
    const area = ink.get(i)
    const other = OTHERS[(c * 3 + r * 5 + ((c * r) % 7)) % 8] ?? 'others'
    return { area: area ?? other, kind: corner ? 'corner' : area ? 'ink' : 'blank' }
  })
}
