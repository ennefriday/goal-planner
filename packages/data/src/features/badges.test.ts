import { addDays } from '@goalwren/domain'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fakeServer, offlineData, TestDevice } from '../testing/harness'

const MONDAY = '2026-12-21'
const daily = { type: 'daily' } as const

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(`${MONDAY}T08:00:00Z`)
})
afterEach(() => world.data.close())

const unseen = async (data = world.data) => (await data.badges.unseen()).map(({ key }) => key)

describe('badges waiting to be celebrated', () => {
  it('wait in the order they were earned, until they are seen', async () => {
    const { data } = world
    expect(await data.badges.unseen()).toEqual([])
    const goal = await data.goals.create({ title: 'Sing' })
    const habit = await data.habits.create({ name: 'Practise', schedule: daily })
    await data.habits.tick(habit)
    await data.goals.setStatus(goal, 'completed')
    expect(await data.badges.unseen()).toEqual([
      { key: 'first_goal', earnedOn: MONDAY, item: 'Sing' },
      { key: 'first_habit', earnedOn: MONDAY, item: 'Practise' },
      { key: 'first_goal_completed', earnedOn: MONDAY, item: 'Sing' },
    ])

    await data.badges.markSeen(['first_goal', 'first_habit'])
    await data.badges.markSeen(['first_goal'])
    expect(await unseen()).toEqual(['first_goal_completed'])
    expect(await data.badges.list()).toHaveLength(3)
  })

  it('come once, however often the same thing is done', async () => {
    const { data } = world
    const habit = await data.habits.create({ name: 'Read', schedule: daily })
    await data.habits.tick(habit)
    await data.badges.markSeen(['first_habit'])
    await data.habits.untick(habit)
    await data.habits.tick(habit)
    expect(await unseen()).toEqual([])
  })

  it('keep the name of a habit that is deleted', async () => {
    const { data, clock } = world
    const habit = await data.habits.create({ name: 'Read', schedule: daily })
    for (let n = 0; n < 7; n++) {
      clock.now = `${addDays(MONDAY, n)}T08:00:00Z`
      await data.habits.tick(habit)
    }
    await data.habits.trash(habit)
    const streak = (await data.badges.list()).find(({ key }) => key === 'streak_days_7')
    expect(streak).toEqual({ key: 'streak_days_7', earnedOn: '2026-12-27', item: 'Read' })
  })

  it('leave out a badge that only a newer version knows', async () => {
    const { data, store } = world
    await store.write((writer) =>
      writer.save('badges_earned', crypto.randomUUID(), {
        badgeKey: 'streak_days_1000',
        earnedOn: MONDAY,
      }),
    )
    expect(await data.badges.list()).toEqual([])
  })

  it('are only celebrated where they were earned, also after a restart', async () => {
    const server = fakeServer()
    const user = await server.newUser()
    const phone = await TestDevice.start(server, user)
    const laptop = await TestDevice.start(server, user)
    await phone.settle()
    const habit = await phone.data.habits.create({ name: 'Read', schedule: daily })
    await phone.data.habits.tick(habit)
    await phone.settle()
    await laptop.settle()
    expect((await laptop.data.badges.list()).map(({ key }) => key)).toEqual(['first_habit'])
    expect(await unseen(laptop.data)).toEqual([])
    await phone.restart()
    expect(await unseen(phone.data)).toEqual(['first_habit'])
    phone.data.close()
    laptop.data.close()
  })
})
