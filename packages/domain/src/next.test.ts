import { describe, expect, it } from 'vitest'
import { nextSteps } from './next'

type Status = 'todo' | 'done' | 'cancelled'
const task = (name: string, dueDate: string | null = null, status: Status = 'todo') => ({
  name,
  dueDate,
  status,
})
const milestone = (name: string, more: object = {}) => ({
  name,
  status: 'not_started' as const,
  manualProgress: null,
  dueDate: null as string | null,
  tasks: [] as ReturnType<typeof task>[],
  ...more,
})
const plan = (more: object = {}) => ({
  status: 'active' as const,
  milestones: [] as ReturnType<typeof milestone>[],
  tasks: [] as ReturnType<typeof task>[],
  ...more,
})
const names = (work: Partial<Parameters<typeof nextSteps>[0]>) =>
  nextSteps({ plans: [], milestones: [], tasks: [], ...work }).map(
    ({ item }) => (item as unknown as { name: string }).name,
  )

describe('nextSteps', () => {
  it('goes by date, then by the order given, with undated things last', () => {
    const tasks = [
      task('no date'),
      task('late', '2026-12-01'),
      task('b', '2026-12-24'),
      task('c', '2026-12-24'),
    ]
    expect(names({ tasks })).toEqual(['late', 'b', 'c', 'no date'])
  })

  it('leaves out what is done, cancelled or in the trash', () => {
    const gone = { ...task('gone'), deletedAt: '2026-12-01T00:00:00Z' }
    expect(names({ tasks: [task('a', null, 'done'), task('b', null, 'cancelled'), gone] })).toEqual(
      [],
    )
  })

  it('shows a milestone only once no open task is left in it', () => {
    const milestones = [
      milestone('with tasks', { tasks: [task('inside')] }),
      milestone('all done', { tasks: [task('x', null, 'done')] }),
      milestone('empty'),
      milestone('reached', { status: 'completed', tasks: [task('left over')] }),
    ]
    expect(names({ milestones })).toEqual(['inside', 'all done', 'empty'])
  })

  it('gives undated tasks the date of their milestone', () => {
    const milestones = [
      milestone('m', { dueDate: '2026-12-25', tasks: [task('inside'), task('own', '2026-12-24')] }),
    ]
    expect(names({ milestones, tasks: [task('loose', '2026-12-26')] })).toEqual([
      'own',
      'inside',
      'loose',
    ])
  })

  it('skips plans that rest, but not the tasks a trashed plan or milestone left behind', () => {
    const inside = (name: string) => ({ tasks: [task(name)] })
    const trashed = { deletedAt: '2026-12-01T00:00:00Z' }
    const plans = [
      plan({ status: 'on_hold', ...inside('held') }),
      plan({ status: 'cancelled', ...inside('cancelled') }),
      plan({ status: 'draft', ...inside('draft') }),
      plan({
        ...trashed,
        status: 'cancelled',
        milestones: [milestone('m', { ...trashed, dueDate: '2026-12-01', ...inside('kept') })],
      }),
    ]
    expect(names({ plans })).toEqual(['draft', 'kept'])
  })
})
