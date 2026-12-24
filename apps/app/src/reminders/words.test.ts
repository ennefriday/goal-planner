import type { PlannedReminder } from '@goalwren/domain'
import { expect, it } from 'vitest'
import { toReminder } from './words'

const planned = (kind: PlannedReminder['kind'], names: string[]): PlannedReminder => ({
  id: 1,
  at: new Date('2026-12-23T05:00:00Z'),
  kind,
  names,
  habitId: kind === 'general' ? null : 'h1',
  day: '2026-12-23',
  time: '06:00',
})
const read = (kind: PlannedReminder['kind'], ...names: string[]) => {
  const { title, body } = toReminder(planned(kind, names))
  return [title, body]
}

it('names the habit, and says why it comes again', () => {
  expect(read('first', 'Pray')).toEqual(['Pray', 'It’s time.'])
  expect(read('follow_up', 'Pray')).toEqual(['Pray', 'Still open today.'])
  expect(read('snooze', 'Pray')).toEqual(['Pray', 'Snoozed earlier. Still open.'])
})

it('names what is open in the general reminder, up to three', () => {
  expect(read('general', 'Read')).toEqual(['Read', 'Still open today.'])
  expect(read('general', 'Read', 'Walk')).toEqual(['2 habits still open', 'Read and Walk'])
  expect(read('snooze', 'A', 'B', 'C', 'D', 'E')).toEqual([
    '5 habits still open',
    'A, B, C and 2 more',
  ])
})

it('carries what a tap needs', () => {
  expect(toReminder(planned('general', ['Read']))).toMatchObject({
    id: 1,
    at: new Date('2026-12-23T05:00:00Z'),
    slot: { habitId: null, day: '2026-12-23', time: '06:00' },
  })
})

it('names a routine, and says which one a tap opens', () => {
  const routine = { ...planned('first', ['Morning']), habitId: null, routineId: 'r1' }
  expect(toReminder(routine)).toMatchObject({
    title: 'Morning',
    body: 'It’s time.',
    slot: { habitId: null, routineId: 'r1', day: '2026-12-23', time: '06:00' },
  })
})
