import { beforeEach, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'
import type { LinkOption } from './links'

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData('2026-12-23T11:00:00Z')
})

/** The tree as nested names. */
const names = (options: LinkOption[]): unknown[] =>
  options.map(({ title, under }) => (under.length ? [title, ...names(under)] : title))

async function plant() {
  const { goals, plans, milestones, tasks, categories } = world.data
  const health = await categories.create({ name: 'Health', icon: 'heart-pulse', color: 'health' })
  const goal = await goals.create({ title: 'Get fit', categoryId: health })
  const plan = await plans.create({ title: 'Winter', parent: { type: 'goals', id: goal } })
  const milestone = await milestones.create({
    title: 'Run 5 km',
    parent: { type: 'plans', id: plan },
  })
  const task = await tasks.create({
    title: 'Buy shoes',
    parent: { type: 'milestones', id: milestone },
  })
  world.clock.now = '2026-12-23T11:05:00Z'
  await milestones.create({ title: 'Move house' })
  return { goal, plan, milestone, task }
}

it('puts everything under its parent, and what has no goal last', async () => {
  const { goal } = await plant()
  const tree = await world.data.links.tree(['goals', 'plans', 'milestones', 'tasks'])
  expect(names(tree)).toEqual([['Get fit', ['Winter', ['Run 5 km', 'Buy shoes']]], 'Move house'])
  expect(tree[0]).toMatchObject({ type: 'goals', id: goal, area: { color: 'health' } })
  expect(tree[0]?.under[0]?.under[0]).toMatchObject({
    type: 'milestones',
    area: { color: 'health' },
  })
  expect(names(await world.data.links.tree(['goals', 'plans']))).toEqual([['Get fit', 'Winter']])
})

it('leaves out what is finished, and finds what is still open under it', async () => {
  const { data } = world
  const { goal, plan, milestone } = await plant()
  const tree = async (chosen?: string) =>
    names(await data.links.tree(['goals', 'plans', 'milestones'], chosen))
  await data.plans.setStatus(plan, 'completed')
  expect(await tree()).toEqual(['Get fit', 'Run 5 km', 'Move house'])
  // A form must still be able to show the one it has.
  expect(await tree(milestone)).toEqual([['Get fit', ['Winter', 'Run 5 km']], 'Move house'])
  await data.goals.archive(goal)
  expect(await tree()).toEqual(['Run 5 km', 'Move house'])
  await data.milestones.trash(milestone)
  expect(await tree()).toEqual(['Move house'])
})
