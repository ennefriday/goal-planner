import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { defaultAreaId, fixedId, newId } from './ids'

it('builds the same id for the same parts, on every device and in every version', () => {
  // If this fails, installed apps would make a second row for the same day. Never change these.
  const habit = 'c0a1f0de-0000-4000-8000-000000000001'
  expect(fixedId('habit_logs', habit, '2026-12-23')).toBe('ed196b9c-da0c-5328-975f-f21fc076a3e7')
  expect(fixedId('profiles')).not.toBe(fixedId('tags'))
  expect(fixedId('habit_logs', habit, '2026-12-24')).not.toBe(
    fixedId('habit_logs', habit, '2026-12-23'),
  )
  expect(fixedId('habit_schedules', habit, '2026-12-23')).not.toBe(
    fixedId('habit_logs', habit, '2026-12-23'),
  )
})

it('makes a new id every time otherwise', () => {
  expect(newId()).not.toBe(newId())
})

it('builds the id of a usual life area as the database does', () => {
  const user = 'c0a1f0de-0000-4000-8000-000000000001'
  const md5 = createHash('md5').update(`goalwren:${user}:category:health`).digest('hex')
  const id = defaultAreaId(user, 'health')
  expect(id.replaceAll('-', '')).toBe(`${md5.slice(0, 12)}8${md5.slice(13, 16)}a${md5.slice(17)}`)
})
