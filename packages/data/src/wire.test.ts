import { expect, it } from 'vitest'
import { blank, TABLES } from './tables'
import { cleanText, fromWire, toWire } from './wire'

it('writes times of Postgres the way the device keeps them', () => {
  expect(
    fromWire({
      id: 'a',
      user_id: 'u',
      field_times: { time: 'x' },
      purged_at: null,
      time: '06:00:00',
      day_ends_at: 90,
      logged_at: '2026-12-23T06:00:00.123456+00:00',
      at: '2026-12-23T07:00:00+01:00',
      every_n_days: 3,
      title: '06:00:00',
      detail: { some_key: '06:00:00' },
    }),
  ).toEqual({
    id: 'a',
    time: '06:00',
    dayEndsAt: 90,
    loggedAt: '2026-12-23T06:00:00.123Z',
    at: '2026-12-23T06:00:00.000Z',
    everyNDays: 3,
    title: '06:00:00',
    detail: { some_key: '06:00:00' },
  })
})

it('gives back every column name of every table', () => {
  for (const table of TABLES) {
    const row = { ...blank(table), ...(table === 'activity' && { at: '2026-12-23T06:00:00.000Z' }) }
    expect(fromWire(toWire(row)), table).toEqual(row)
  }
})

it('takes out what Postgres cannot store, and keeps whole emoji', () => {
  expect(cleanText({ a: ['x\0y', '👍🏽', '👍'.slice(0, 1)], b: null, c: 1 })).toEqual({
    a: ['xy', '👍🏽', ''],
    b: null,
    c: 1,
  })
})
