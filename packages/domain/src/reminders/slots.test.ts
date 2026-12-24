import { expect, it } from 'vitest'
import { isSameSlot, readSlots } from './slots'

const at = { day: '2026-12-23', time: '06:00' }

it('reads what this version leaves on the phone', () => {
  const slots = [
    { type: 'task', id: 't1', ...at },
    { type: 'morning', ...at },
  ]
  expect(readSlots(JSON.parse(JSON.stringify(slots)))).toEqual(slots)
})

it('reads what an older version left there', () => {
  expect(readSlots({ habitId: 'h1', ...at })).toEqual([{ type: 'habit', id: 'h1', ...at }])
  expect(readSlots({ habitId: null, routineId: 'r1', ...at })).toEqual([
    { type: 'routine', id: 'r1', ...at },
  ])
  expect(readSlots({ habitId: null, ...at })).toEqual([{ type: 'general', ...at }])
})

it('makes nothing of the test reminder, or of what it does not know', () => {
  for (const saved of [
    null,
    undefined,
    'x',
    {},
    { type: 'later', ...at },
    [null, { type: 'task' }],
  ])
    expect(readSlots(saved)).toEqual([])
})

it('tells two things at one time apart', () => {
  const task = { type: 'task', id: 'a', ...at } as const
  expect(isSameSlot(task, { ...task })).toBe(true)
  expect(isSameSlot(task, { ...task, id: 'b' })).toBe(false)
  expect(isSameSlot(task, { ...task, type: 'habit' })).toBe(false)
  expect(isSameSlot(task, { ...task, time: '07:00' })).toBe(false)
})
