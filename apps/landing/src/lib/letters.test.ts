import { expect, test } from 'vitest'
import { NAME, tilesOf } from './letters'

test('the name stands in 365 tiles, a year of them', () => {
  const tiles = tilesOf(NAME, 41)
  expect(tiles.filter((tile) => tile.kind !== 'corner')).toHaveLength(365)
  const row = (r: number) =>
    tiles.slice(r * 41, r * 41 + 41).map((tile) => (tile.kind === 'ink' ? '#' : '.'))
  expect(row(0)).not.toContain('#')
  expect(row(8)).not.toContain('#')
  expect(row(1).join('')).toBe('...####...........#'.padEnd(41, '.'))
})
