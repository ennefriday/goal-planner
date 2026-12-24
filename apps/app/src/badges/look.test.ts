import { BADGES } from '@goalwren/domain'
import { expect, it } from 'vitest'
import { LOOKS } from './look'

it('gives every badge its own icon', () => {
  expect(new Set(BADGES.map((key) => LOOKS[key].icon)).size).toBe(BADGES.length)
})

it('never puts two tiles of one colour next to each other', () => {
  for (const columns of [3, 5]) {
    const place = (index: number) => [Math.floor(index / columns), index % columns] as const
    BADGES.forEach((key, index) => {
      BADGES.slice(0, index).forEach((other, before) => {
        const [row, column] = place(index)
        const [otherRow, otherColumn] = place(before)
        if (Math.abs(row - otherRow) > 1 || Math.abs(column - otherColumn) > 1) return
        expect(LOOKS[other].area, `${other} and ${key}`).not.toBe(LOOKS[key].area)
      })
    })
  }
})
