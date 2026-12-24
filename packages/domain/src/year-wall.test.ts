import { expect, it } from 'vitest'
import { addDays, daysBetween, weekdayOf } from './day'
import { yearWall } from './year-wall'

const PHONE = 358
const DESKTOP = 1040
const room = (width: number, name = 30) => ({ width, tile: 13, name })
const YEAR = { start: '2026-01-01', end: '2026-12-31' }

it('has every day once, in a column for its week and a row for its weekday', () => {
  for (const [period, width] of [
    [YEAR, PHONE],
    [YEAR, DESKTOP],
    [{ start: '2025-12-22', end: '2026-12-24' }, 288],
  ] as const) {
    const lines = yearWall(period, 'monday', room(width))
    const tiles = lines.flatMap((line, index) =>
      line.tiles.map((tile) => ({ ...tile, week: index * line.columns + tile.column })),
    )
    expect(tiles.map(({ day }) => day)).toEqual(
      Array.from({ length: daysBetween(period.start, period.end) + 1 }, (_, i) =>
        addDays(period.start, i),
      ),
    )
    for (const { day, row } of tiles) expect(row).toBe((weekdayOf(day) + 6) % 7)
    expect(new Set(tiles.map(({ week, row }) => `${week} ${row}`)).size).toBe(tiles.length)
  }
})

it('is one line on a desktop, and folds where the screen is narrow', () => {
  const shape = (width: number) =>
    yearWall(YEAR, 'monday', room(width)).map(({ columns }) => columns)
  expect(shape(DESKTOP)).toEqual([53])
  expect(shape(PHONE)).toEqual([27, 27])
  expect(shape(288)).toEqual([18, 18, 18])
  // Never into more than four, however little room there is.
  expect(shape(60)).toHaveLength(4)
})

it('gives a leap year that begins on the last day of a week its 54th column', () => {
  const [line] = yearWall({ start: '2028-01-01', end: '2028-12-31' }, 'sunday', room(DESKTOP))
  expect(line?.columns).toBe(54)
  expect(line?.tiles).toHaveLength(366)
  expect(line?.tiles[0]).toMatchObject({ column: 0, row: 6 })
  expect(line?.tiles.at(-1)).toMatchObject({ day: '2028-12-31', column: 53, row: 0 })
})

it('names months where they begin, and none twice in one place', () => {
  const names = (width: number, period = YEAR) =>
    yearWall(period, 'monday', room(width)).map(({ months }) =>
      months.map(({ day, column }) => `${day.slice(0, 7)} at ${column}`),
    )
  expect(names(DESKTOP)[0]).toHaveLength(12)
  expect(names(DESKTOP)[0]?.slice(0, 2)).toEqual(['2026-01 at 0', '2026-02 at 4'])
  // The second line begins on 6 July. August is far enough away.
  expect(names(PHONE)[1]?.slice(0, 2)).toEqual(['2026-07 at 0', '2026-08 at 3'])
  // It begins on 22 December, and January is only a week further.
  expect(names(DESKTOP, { start: '2025-12-22', end: '2026-12-24' })[0]?.[0]).toBe('2026-01 at 1')
  // Large text needs twice the room, so every other month has to do.
  const [line] = yearWall(YEAR, 'monday', room(DESKTOP, 100))
  expect(line?.months.map(({ day }) => day.slice(5, 7))).toEqual([
    '01',
    '03',
    '05',
    '07',
    '09',
    '11',
  ])
})
