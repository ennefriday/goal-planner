import type { PlannedReminder, ReminderPart } from '@goalwren/domain'
import { describe, expect, it } from 'vitest'
import { toReminder } from './words'

const TODAY = '2026-12-23'
const part = (type: ReminderPart['type'], ...names: string[]): ReminderPart => ({
  type,
  day: TODAY,
  time: '06:00',
  names,
})
const task = (title: string, day?: string, time: string | null = null): ReminderPart => ({
  ...part('task', title),
  due: day ? { day, time } : null,
})
const deadline = (type: 'goal' | 'milestone', title: string, inDays: number) => ({
  ...part(type, title),
  inDays,
})
const morning = (late: number, ...names: string[]) => ({ ...part('morning', ...names), late })
const yesterday = (one: ReminderPart) => ({ ...one, day: '2026-12-22' })

const planned = (parts: ReminderPart[], kind: PlannedReminder['kind'] = 'first') => ({
  id: 1,
  at: new Date('2026-12-23T06:00:00Z'),
  kind,
  on: TODAY,
  date: TODAY,
  time: '07:00',
  parts,
})
const read = (parts: ReminderPart | ReminderPart[], kind?: PlannedReminder['kind']) => {
  const { title, body } = toReminder(planned([parts].flat(), kind), 'en-GB')
  return [title, body]
}

describe('one thing', () => {
  it('a habit or routine by its name, and why it comes again', () => {
    for (const type of ['habit', 'routine'] as const) {
      expect(read(part(type, 'Pray'))).toEqual(['Pray', 'It’s time.'])
      expect(read(part(type, 'Pray'), 'follow_up')).toEqual(['Pray', 'Still open today.'])
      expect(read(part(type, 'Pray'), 'snooze')).toEqual(['Pray', 'Snoozed earlier. Still open.'])
      expect(read(part(type, 'Pray'), 'held')).toEqual(['Pray', 'Set for 6:00. Still open.'])
    }
  })

  it('says which day it is still open from', () => {
    const late = yesterday(part('habit', 'Pray'))
    expect(read(late, 'held')).toEqual(['Pray', 'Still open from yesterday.'])
    expect(read({ ...late, day: '2026-12-21' }, 'snooze')).toEqual([
      'Pray',
      'Still open from Monday.',
    ])
    expect(read(yesterday(part('general', 'Read')), 'held')).toEqual([
      'Read',
      'Still open from yesterday.',
    ])
  })

  it('the open habits, up to three', () => {
    expect(read(part('general', 'Read'))).toEqual(['Read', 'Still open today.'])
    expect(read(part('general', 'Read', 'Walk'))).toEqual(['2 habits still open', 'Read and Walk.'])
    expect(read(part('general', 'A', 'B', 'C', 'D', 'E'), 'snooze')).toEqual([
      '5 habits still open',
      'A, B, C and 2 more.',
    ])
    expect(read(yesterday(part('general', 'Read', 'Walk')), 'held')).toEqual([
      '2 habits open from yesterday',
      'Read and Walk.',
    ])
  })

  it('a task, and when it is due', () => {
    expect(read(task('Call', TODAY, '07:00'))).toEqual(['Call', 'It’s time.'])
    expect(read(task('Call', TODAY, '08:00'))).toEqual(['Call', 'Due today at 8:00.'])
    expect(read(task('Call', '2026-12-24', '07:00'))).toEqual(['Call', 'Due tomorrow at 7:00.'])
    expect(read(task('Call', '2026-12-26'))).toEqual(['Call', 'Due Saturday.'])
    expect(read(task('Call', '2027-02-12'))[1]).toMatch(/^Due Fri,? 12 Feb\.$/)
    expect(read(task('Call'))).toEqual(['Call', 'You set this reminder.'])
    expect(read(task('Call', TODAY, '06:00'), 'held')).toEqual(['Call', 'Was due today at 6:00.'])
    expect(read(task('Call', '2026-12-22'))).toEqual(['Call', 'Was due yesterday.'])
    expect(read(task('Call', TODAY, '06:50'), 'snooze')).toEqual([
      'Call',
      'Snoozed earlier. Still open.',
    ])
  })

  it('the morning', () => {
    expect(read(morning(0, 'Milk'))).toEqual(['Milk', 'Due today.'])
    expect(read(morning(1, 'Milk'))).toEqual(['Milk', 'Due today. And 1 from an earlier day.'])
    expect(read(morning(2, 'Milk', 'Bread'))).toEqual([
      '2 tasks due today',
      'Milk and Bread. And 2 from earlier days.',
    ])
    expect(read(morning(1))).toEqual([
      '1 task still open',
      'From an earlier day. Do it, move it or let it go.',
    ])
    expect(read(morning(4))).toEqual([
      '4 tasks still open',
      'From earlier days. Do them, move them or let them go.',
    ])
  })

  it('a date that is near', () => {
    expect(read(deadline('goal', 'Run', 7))).toEqual(['Run', 'Your goal is due in 7 days.'])
    expect(read(deadline('goal', 'Run', 0))).toEqual(['Run', 'Your goal is due today.'])
    expect(read(deadline('milestone', 'Exam', 1))).toEqual([
      'Exam',
      'Your milestone is due tomorrow.',
    ])
  })

  it('the evening, the week, and the last one', () => {
    expect(read(part('evening'))).toEqual(['How was today?', 'One tap on a face is enough.'])
    expect(read(part('review'))).toEqual(['Your week', 'Take a short look back.'])
    expect(read(part('paused'))).toEqual(['Reminders are paused', 'Until you open Goalwren.'])
  })
})

describe('several things in one', () => {
  it('the evening with the open habits', () => {
    expect(read([part('general', 'Read'), part('evening')])).toEqual([
      'Read',
      'Still open. How was today?',
    ])
    expect(read([part('general', 'Read', 'Walk'), part('evening')])).toEqual([
      '2 habits still open',
      'Read and Walk. How was today?',
    ])
  })

  it('the morning with dates that are near', () => {
    const dates = [
      deadline('goal', 'Run', 7),
      deadline('goal', 'Paint', 0),
      deadline('milestone', 'Exam', 0),
    ]
    expect(read([morning(0, 'Milk'), ...dates])).toEqual([
      'Milk',
      'Due today. Goal dates: Paint and Exam today, Run in 7 days.',
    ])
    expect(read(dates)).toEqual(['3 dates coming up', 'Paint and Exam today, Run in 7 days.'])
  })

  it('everything at once, whatever the order it was planned in', () => {
    const [title, body] = read([
      part('review'),
      part('evening'),
      deadline('goal', 'Run', 1),
      morning(1),
      part('general', 'Read', 'Walk'),
    ])
    expect(title).toBe('2 habits still open')
    expect(body).toBe(
      'Read and Walk. 1 task still open from an earlier day. Goal dates: Run tomorrow. How was today? Your week is ready to look back on.',
    )
  })

  it('what the quiet hours held back', () => {
    const held = [
      yesterday(part('habit', 'Stretch')),
      part('habit', 'Pray'),
      task('Fly', TODAY, '06:30'),
      morning(0, 'Milk'),
    ]
    expect(read(held, 'held')).toEqual([
      'After your quiet hours',
      'Open from yesterday: Stretch. Still open: Pray and Fly. Due today: Milk.',
    ])
  })

  it('names a habit once, and keeps a name that ends with a mark', () => {
    expect(read([part('habit', 'Pray'), part('habit', 'Pray'), task('Call!')], 'held')[1]).toBe(
      'Still open: Pray and Call!',
    )
  })
})

it('carries what a tap needs, and nothing of what was only for the words', () => {
  const reminder = toReminder(planned([{ ...task('Call', TODAY, '07:00'), id: 't1' }]))
  expect(reminder).toMatchObject({ id: 1, at: new Date('2026-12-23T06:00:00Z') })
  expect(reminder.slots).toEqual([{ type: 'task', id: 't1', day: TODAY, time: '06:00' }])
})
