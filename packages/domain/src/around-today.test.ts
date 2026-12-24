import { expect, it } from 'vitest'
import { aroundToday } from './around-today'

it('sorts by date around today, and keeps undated things apart', () => {
  const items = [
    { name: 'later', day: '2027-01-02' },
    { name: 'none', day: null },
    { name: 'past', day: '2026-12-01' },
    { name: 'today', day: '2026-12-23' },
    { name: 'also later', day: '2027-01-02' },
    { name: 'long past', day: '2026-01-01' },
  ]
  const names = (group: typeof items) => group.map(({ name }) => name)
  const { before, ahead, undated } = aroundToday(items, ({ day }) => day, '2026-12-23')
  expect(names(before)).toEqual(['long past', 'past'])
  expect(names(ahead)).toEqual(['today', 'later', 'also later'])
  expect(names(undated)).toEqual(['none'])
})
