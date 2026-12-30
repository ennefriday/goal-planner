import { expect, it } from 'vitest'
import { isCopy, kept, nameFor } from './retention.ts'

const at = (moment: string) => new Date(moment)
const days = (names: string[]) => names.map((name) => name.slice(9, 19))

/** One copy a night, each time throwing away what is no longer needed. */
function nights(from: string, count: number, skip: (night: number) => boolean = () => false) {
  let copies: string[] = []
  const after: { night: Date; copies: string[] }[] = []
  for (let n = 0; n < count; n++) {
    if (skip(n)) continue
    const night = new Date(at(from).getTime() + n * 86_400_000)
    copies = kept([...copies, nameFor(night)], night)
    after.push({ night, copies })
  }
  return after
}

it('names a copy after its moment', () => {
  const name = nameFor(at('2027-01-02T03:07:59Z'))
  expect(name).toBe('goalwren-2027-01-02T0307Z.tar.gz.age')
  expect(isCopy(name)).toBe(true)
  expect(isCopy('README.md')).toBe(false)
})

it('over 120 nights it keeps 14 nights and the first of three months', () => {
  const runs = nights('2026-12-30T02:17:00Z', 120)
  for (const { night, copies } of runs) {
    const ages = days(copies).map((day) => (night.getTime() - Date.parse(day)) / 86_400_000)
    expect(Math.max(...ages)).toBeLessThan(93)
    expect(copies.length).toBeLessThanOrEqual(17)
    expect(new Set(copies).size).toBe(copies.length)
  }
  const last = runs.at(-1)
  expect(last?.night.toISOString().slice(0, 10)).toBe('2027-04-28')
  expect(days(last?.copies ?? [])).toEqual([
    '2027-02-01',
    '2027-03-01',
    '2027-04-01',
    ...Array.from({ length: 14 }, (_, n) => `2027-04-${15 + n}`),
  ])
})

it('nights without a copy cost none of the others', () => {
  const runs = nights('2027-01-01T02:17:00Z', 60, (n) => n >= 20 && n < 50)
  expect(days(runs.at(-1)?.copies ?? [])).toEqual([
    '2027-01-01',
    '2027-01-17',
    '2027-01-18',
    '2027-01-19',
    '2027-01-20',
    ...Array.from({ length: 10 }, (_, n) =>
      new Date(Date.UTC(2027, 1, 20 + n)).toISOString().slice(0, 10),
    ),
  ])
})

it('a month without its first night keeps the first there is', () => {
  const runs = nights('2027-01-20T02:17:00Z', 40, (n) => n === 12 || n === 13)
  expect(days(runs.at(-1)?.copies ?? [])[1]).toBe('2027-02-03')
})

it('a second copy on one day replaces nothing', () => {
  const morning = nameFor(at('2027-01-02T02:17:00Z'))
  const evening = nameFor(at('2027-01-02T18:00:00Z'))
  expect(kept([morning, evening], at('2027-01-02T18:00:00Z'))).toEqual([morning, evening])
})
