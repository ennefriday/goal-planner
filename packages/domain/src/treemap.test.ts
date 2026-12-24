import { describe, expect, it } from 'vitest'
import { type Placed, treemapOf, wallOf } from './treemap'

const BOX = { width: 358, height: 300 }
const area = ({ width, height }: { width: number; height: number }) => width * height
const overlap = (a: Placed, b: Placed) => {
  const wide = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const high = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return Math.max(0, wide) * Math.max(0, high)
}

const WALLS: [string, number[]][] = [
  ['one', [5]],
  ['two that are the same', [3, 3]],
  ['ten that are the same', Array(10).fill(1)],
  ['the example of the paper', [6, 6, 4, 3, 2, 2, 1]],
  ['one that is nearly everything', [1000, 3, 2, 1]],
  ['shares that grow', [1, 2, 3, 5, 8, 13]],
  ['a real year', [412, 366, 301, 122, 121, 57, 44, 13, 8, 2, 1]],
]

describe('a wall of tiles', () => {
  it.each(WALLS)('%s: exact shares, no overlap, and no gap', (_, values) => {
    for (const box of [BOX, { width: 1040, height: 320 }, { width: 100, height: 700 }]) {
      const tiles = treemapOf(values, box)
      const total = values.reduce((a, b) => a + b, 0)
      expect(tiles).toHaveLength(values.length)
      tiles.forEach((tile, index) => {
        expect(area(tile) / area(box)).toBeCloseTo((values[index] ?? 0) / total, 9)
        expect(tile.x).toBeGreaterThanOrEqual(-1e-6)
        expect(tile.y).toBeGreaterThanOrEqual(-1e-6)
        expect(tile.x + tile.width).toBeLessThanOrEqual(box.width + 1e-6)
        expect(tile.y + tile.height).toBeLessThanOrEqual(box.height + 1e-6)
        for (const other of tiles.slice(index + 1)) expect(overlap(tile, other)).toBeLessThan(1e-6)
      })
      // Inside, without overlap, and as large together as the box: nothing is left uncovered.
      expect(tiles.reduce((sum, tile) => sum + area(tile), 0)).toBeCloseTo(area(box), 5)
    }
  })

  it('lays the example of the paper as the paper does', () => {
    const tiles = treemapOf([6, 6, 4, 3, 2, 2, 1], { width: 6, height: 4 })
    expect(tiles.slice(0, 3).map(({ width, height }) => [width, height])).toEqual([
      [3, 2],
      [3, 2],
      [expect.closeTo(12 / 7), expect.closeTo(7 / 3)],
    ])
  })

  it('has nothing to show for nothing', () => {
    expect(treemapOf([], BOX)).toEqual([])
    expect(wallOf([{ value: 0 }], BOX, () => true)).toEqual([])
  })
})

describe('tiles that are too small to read', () => {
  const isReadable = ({ width, height }: { width: number; height: number }) =>
    width >= 88 && height >= 60
  const wall = (values: number[]) =>
    wallOf(
      values.map((value) => ({ value })),
      BOX,
      isReadable,
    ).map(({ items }) => items.map(({ value }) => value))

  it('stand alone, largest first, while each can be read', () => {
    expect(wall([2, 5, 3])).toEqual([[5], [3], [2]])
  })

  it('share the last tile, as few of them as it takes', () => {
    expect(wall([100, 60, 40, 2, 1])).toEqual([[100], [60], [40, 2, 1]])
    expect(wall([40, 30, 25, 5, 4, 4])).toEqual([[40], [30], [25], [5, 4, 4]])
  })

  it('never leaves one alone in it, and keeps the shares exact', () => {
    expect(wall([99, 1])).toEqual([[99], [1]])
    expect(wall([990, 3, 2])).toEqual([[990], [3, 2]])
    for (const [, values] of WALLS) {
      const total = values.reduce((a, b) => a + b, 0)
      const found = wallOf(
        values.map((value) => ({ value })),
        BOX,
        isReadable,
      )
      expect(found.reduce((sum, { value }) => sum + value, 0)).toBe(total)
      for (const tile of found) expect(area(tile) / area(BOX)).toBeCloseTo(tile.value / total, 9)
      expect(found.filter(({ items }) => items.length > 1).length).toBeLessThanOrEqual(1)
    }
  })
})
