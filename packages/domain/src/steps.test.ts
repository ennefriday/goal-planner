import { describe, expect, it } from 'vitest'
import { milestoneState, moveStep, openAtFirst, stepTree } from './steps'

type Under = { planId?: string; milestoneId?: string; deletedAt?: string; status?: string }
const plan = (id: string, more: Under = {}) => ({ id, deletedAt: null, status: 'active', ...more })
const milestone = (id: string, more: Under = {}) => ({
  id,
  deletedAt: null,
  status: 'not_started',
  planId: null,
  ...more,
})
const task = (id: string, more: Under = {}) => ({
  id,
  deletedAt: null,
  status: 'todo',
  planId: null,
  milestoneId: null,
  ...more,
})
const GONE = { deletedAt: '2026-12-01T00:00:00Z' }

/** The tree with ids only, so a test can be read. */
const outline = (tree: ReturnType<typeof small>) => {
  const branch = (b: (typeof tree.milestones)[number]) => [b.milestone.id, b.tasks.map((t) => t.id)]
  return {
    plans: tree.plans.map((p) => [p.plan.id, p.milestones.map(branch), p.tasks.map((t) => t.id)]),
    milestones: tree.milestones.map(branch),
    tasks: tree.tasks.map((t) => t.id),
  }
}
const small = () =>
  stepTree({
    plans: [plan('p')],
    milestones: [milestone('pm', { planId: 'p' }), milestone('m')],
    tasks: [
      task('t1', { milestoneId: 'pm' }),
      task('t2', { planId: 'p' }),
      task('t3', { milestoneId: 'm' }),
      task('t4'),
      task('gone', GONE),
    ],
  })

describe('the tree', () => {
  it('puts everything under its nearest parent, in the order given', () => {
    expect(outline(small())).toEqual({
      plans: [['p', [['pm', ['t1']]], ['t2']]],
      milestones: [['m', ['t3']]],
      tasks: ['t4'],
    })
  })

  it('moves the tasks of trashed parents up, as progress counts them', () => {
    const tree = stepTree({
      plans: [plan('kept'), plan('trashed', GONE)],
      milestones: [
        milestone('a', { planId: 'kept', ...GONE }),
        milestone('b', { planId: 'trashed', ...GONE }),
        milestone('late', { planId: 'trashed' }),
      ],
      tasks: [
        task('in a', { milestoneId: 'a' }),
        task('in b', { milestoneId: 'b' }),
        task('in late', { milestoneId: 'late' }),
        task('in trashed', { planId: 'trashed' }),
      ],
    })
    expect(outline(tree)).toEqual({
      plans: [['kept', [], ['in a']]],
      milestones: [],
      tasks: ['in b', 'in late', 'in trashed'],
    })
  })

  it('starts at a plan: its own milestones and tasks come first', () => {
    const tree = stepTree({
      plans: [],
      milestones: [milestone('m', { planId: 'p' })],
      tasks: [task('t', { planId: 'p' }), task('u', { milestoneId: 'm' })],
    })
    expect(outline(tree)).toEqual({ plans: [], milestones: [['m', ['u']]], tasks: ['t'] })
  })
})

describe('what starts open', () => {
  it('is everything in a short tree that still needs something', () => {
    expect([...openAtFirst(small())]).toEqual(['p', 'pm', 'm'])
    const finished = stepTree({
      plans: [plan('done', { status: 'completed' }), plan('empty')],
      milestones: [milestone('no tasks'), milestone('all done')],
      tasks: [task('t', { milestoneId: 'all done', status: 'done' })],
    })
    expect([...openAtFirst(finished)]).toEqual(['empty'])
  })

  it('is only the next plan and milestone in a long one', () => {
    const count = (n: number) => Array.from({ length: n }, (_, i) => i)
    const tree = stepTree({
      plans: count(5).map((p) => plan(`p${p}`, { status: p === 0 ? 'completed' : 'active' })),
      milestones: count(20).map((m) => milestone(`m${m}`, { planId: `p${m % 5}` })),
      tasks: count(100).map((t) => task(`t${t}`, { milestoneId: `m${t % 20}` })),
    })
    expect([...openAtFirst(tree)]).toEqual(['p1', 'm1'])
  })
})

it('moves past the neighbour on screen, and leaves hidden ones where they are', () => {
  const all = ['a', 'hidden', 'b', 'c']
  const shown = ['a', 'b', 'c']
  expect(moveStep(all, shown, 'b', -1)).toEqual(['b', 'hidden', 'a', 'c'])
  expect(moveStep(all, shown, 'b', 1)).toEqual(['a', 'hidden', 'c', 'b'])
  expect(moveStep(all, shown, 'a', -1)).toEqual(all)
  expect(moveStep(all, shown, 'c', 1)).toEqual(all)
})

it('a milestone with some progress is in progress', () => {
  expect(milestoneState('not_started', 0)).toBe('not_started')
  expect(milestoneState('not_started', 20)).toBe('in_progress')
  expect(milestoneState('cancelled', 20)).toBe('cancelled')
})
