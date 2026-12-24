import { describe, expect, it } from 'vitest'
import { fakeServer, offlineData, TestDevice } from '../testing/harness'

const MORNING = '2026-12-24T08:00:00+01:00'
const fresh = () => offlineData(MORNING)
type World = Awaited<ReturnType<typeof fresh>>

const goalsOf = async ({ data }: World) =>
  (await data.goals.list()).map(({ goal, area }) => [goal.title, area?.color])
const habitsOf = async ({ data }: World) =>
  (await data.habits.list()).map(({ habit, goal, area, times }) => [
    habit.name,
    goal?.title,
    area?.color,
    times.map(({ time }) => time).join(),
  ])
const walk = { words: 'Walk', area: 'health', when: 'morning' } as const
const steps = { withHabit: 'start', without: 'end' } as const

describe('who sees it', () => {
  it('someone with nothing at all, once the first sync is done', async () => {
    const { data, store } = await fresh()
    await store.db.state.update('sync', { complete: false })
    expect(await data.welcome.due()).toBe('unsure')
    expect(await data.welcome.open()).toBeNull()
    await store.db.state.update('sync', { complete: true })
    expect(await data.welcome.due()).toBe('yes')
  })

  it.each<[string, (world: World) => Promise<unknown>]>([
    ['goal', ({ data }) => data.goals.create({ title: 'G' })],
    ['task', ({ data }) => data.tasks.create({ title: 'T' })],
    ['habit', ({ data }) => data.habits.create({ name: 'H', schedule: { type: 'daily' } })],
    ['check-in', ({ data }) => data.checkIns.saveEvening({ mood: 4 }, '2026-12-24')],
    [
      'goal in the trash',
      async ({ data }) => data.goals.trash(await data.goals.create({ title: 'G' })),
    ],
  ])('nobody who has a %s, and that is written down quietly', async (_, make) => {
    const world = await fresh()
    await make(world)
    expect(await world.data.welcome.due()).toBe('used')
    expect(await world.data.welcome.open()).toBeNull()
    await world.data.welcome.settle()
    expect(await world.data.welcome.due()).toBe('no')
    expect((await world.data.profile.get()).onboardingDoneAt).not.toBeNull()
    expect(await world.data.welcome.hint()).toBeNull()
  })

  it('has a thing, but not everything has arrived: it waits to write that down', async () => {
    const { data, store } = await fresh()
    await data.goals.create({ title: 'G' })
    await store.db.state.update('sync', { complete: false })
    expect(await data.welcome.due()).toBe('no')
    await data.welcome.settle()
    expect((await data.profile.get()).onboardingDoneAt).toBeNull()
  })

  it('nobody who finished or left it', async () => {
    const { data } = await fresh()
    await data.welcome.open()
    await data.welcome.finish()
    expect(await data.welcome.due()).toBe('no')
    expect(await data.welcome.open()).toBeNull()
  })
})

describe('the steps', () => {
  it('a goal made halfway doesn’t end it on this device', async () => {
    const { data } = await fresh()
    await data.welcome.open()
    await data.welcome.saveGoal('run 5 km', 'health', 'habit')
    expect(await data.welcome.due()).toBe('yes')
    expect(await data.welcome.open()).toMatchObject({ step: 'habit', goal: { words: 'run 5 km' } })
    await data.welcome.settle()
    expect((await data.profile.get()).onboardingDoneAt).toBeNull()
  })

  it('makes a goal and a daily habit that belongs to it, in the area’s colour', async () => {
    const world = await fresh()
    const { data } = world
    await data.welcome.open()
    await data.welcome.saveGoal('One day I’ll run 5 km', 'health', 'habit')
    const { habit, step } = await data.welcome.saveHabit(walk, steps)
    expect(step).toBe('start')
    expect(await goalsOf(world)).toEqual([['Run 5 km', 'health']])
    expect(await habitsOf(world)).toEqual([['Walk', 'Run 5 km', 'health', '07:00']])
    expect((await data.habits.get(habit.id ?? ''))?.schedule).toEqual({ type: 'daily' })
    // One area, not one for each item.
    expect(await data.categories.list()).toHaveLength(1)
  })

  it('going back changes the same goal and habit', async () => {
    const world = await fresh()
    const { data } = world
    await data.welcome.open()
    await data.welcome.saveGoal('run', 'health', 'habit')
    await data.welcome.saveHabit(walk, steps)
    await data.welcome.go('goal')
    await data.welcome.saveGoal('swim', 'personal', 'habit')
    await data.welcome.saveHabit({ words: ' Go to\nthe pool ', area: null, when: 'any' }, steps)
    expect(await goalsOf(world)).toEqual([['Swim', 'personal']])
    expect(await habitsOf(world)).toEqual([['Go to the pool', 'Swim', 'personal', '']])
  })

  it('takes them back when the words are gone', async () => {
    const world = await fresh()
    const { data } = world
    await data.welcome.open()
    await data.welcome.saveGoal('run', 'health', 'habit')
    await data.welcome.saveHabit(walk, steps)
    expect((await data.welcome.saveGoal('  ', null, 'habit')).goal.id).toBeNull()
    await data.welcome.saveHabit(walk, steps)
    expect(await habitsOf(world)).toEqual([['Walk', undefined, 'health', '07:00']])
    expect(await data.welcome.saveHabit({ ...walk, words: '' }, steps)).toMatchObject({
      step: 'end',
      habit: { id: null },
    })
    expect(await goalsOf(world)).toEqual([])
    expect(await habitsOf(world)).toEqual([])
  })

  it('makes a new one when the first was deleted elsewhere', async () => {
    const world = await fresh()
    const { data } = world
    await data.welcome.open()
    const { goal } = await data.welcome.saveGoal('run', 'health', 'habit')
    await data.goals.trash(goal.id ?? '')
    await data.welcome.saveGoal('run', 'health', 'habit')
    expect(await goalsOf(world)).toEqual([['Run', 'health']])
  })

  it('a refused text saves nothing and keeps the step', async () => {
    const { data } = await fresh()
    await data.welcome.open()
    await data.welcome.go('goal')
    await expect(data.welcome.saveGoal('x'.repeat(301), 'health', 'habit')).rejects.toThrow(
      'Keep it under 300 characters',
    )
    expect(await data.welcome.open()).toMatchObject({ step: 'goal', goal: { id: null } })
    expect(await data.categories.list()).toEqual([])
  })

  it('keeps half-typed words on the device only', async () => {
    const { data, queued } = await fresh()
    await data.welcome.open()
    await data.welcome.keep({ areas: ['mental'], goal: { words: 'half a sen', area: 'mental' } })
    expect(await data.welcome.open()).toMatchObject({
      areas: ['mental'],
      goal: { words: 'half a sen', id: null },
    })
    expect(await queued('goals')).toEqual([])
    expect(await queued('profiles')).toEqual([])
  })

  it('uses the user’s own area of a colour, and never brings back one they deleted', async () => {
    const { data } = await fresh()
    await data.welcome.again()
    const mine = await data.categories.create({
      name: 'Sport',
      icon: 'heart-pulse',
      color: 'health',
    })
    await data.welcome.saveGoal('run', 'health', 'habit')
    expect((await data.goals.list())[0]?.area?.id).toBe(mine)

    await data.welcome.saveGoal('read', 'education', 'habit')
    const usual = (await data.goals.list())[0]?.area?.id ?? ''
    await data.categories.trash(usual)
    await data.welcome.saveGoal('read', 'education', 'habit')
    const next = (await data.goals.list())[0]?.area
    expect(next).toMatchObject({ name: 'Education', color: 'education' })
    expect(next?.id).not.toBe(usual)
  })
})

describe('the last screen', () => {
  it('ends it in the account, and still comes back on the same day', async () => {
    const { data, clock } = await fresh()
    await data.welcome.open()
    await data.welcome.go('end')
    expect((await data.profile.get()).onboardingDoneAt).not.toBeNull()
    expect(await data.welcome.due()).toBe('yes')
    clock.now = '2026-12-25T08:00:00+01:00'
    expect(await data.welcome.due()).toBe('no')
  })
})

describe('seeing it again', () => {
  it('starts empty, only adds, and says nothing to the account', async () => {
    const world = await fresh()
    const { data } = world
    await data.goals.create({ title: 'Old' })
    await data.welcome.settle()
    const before = await data.profile.get()
    await data.welcome.again()
    expect(await data.welcome.due()).toBe('no')
    expect(await data.welcome.open()).toMatchObject({ step: 'areas', areas: [], again: true })
    await data.welcome.saveGoal('new', 'career', 'habit')
    await data.welcome.go('end')
    await data.welcome.finish()
    expect((await goalsOf(world)).map(([title]) => title).sort()).toEqual(['New', 'Old'])
    expect(await data.profile.get()).toEqual(before)
    expect(await data.welcome.open()).toBeNull()
  })
})

describe('the hint after it', () => {
  it('offers what is still missing, until it is put away or two weeks are over', async () => {
    const { data, clock } = await fresh()
    await data.welcome.open()
    expect(await data.welcome.hint()).toBeNull()
    await data.welcome.saveGoal('run', 'health', 'habit')
    await data.welcome.finish()
    expect(await data.welcome.hint()).toBe('habit')
    await data.habits.create({ name: 'H', schedule: { type: 'daily' } })
    expect(await data.welcome.hint()).toBe('check_in')
    expect(await data.welcome.hint({ canCheckIn: false })).toBe('journal')
    await data.checkIns.saveEvening({ mood: 4 }, '2026-12-24')
    expect(await data.welcome.hint()).toBe('journal')
    await data.welcome.setHints(false)
    expect(await data.welcome.hint()).toBeNull()
    await data.welcome.setHints(true)
    expect(await data.welcome.hint()).toBe('journal')
    clock.now = '2027-01-07T08:00:00+01:00'
    expect(await data.welcome.hint()).toBeNull()
  })
})

describe('several devices', () => {
  it('nobody sees it on a second device, whether it is finished there or only begun', async () => {
    const server = fakeServer()
    const user = await server.newUser()
    const phone = await TestDevice.start(server, user)
    await phone.settle()
    await phone.data.welcome.open()
    await phone.data.welcome.keep({ areas: ['career', 'health'] })
    await phone.data.welcome.go('goal')
    await phone.settle()

    // Nothing is made yet, so another device goes on from there.
    const tablet = await TestDevice.start(server, user)
    expect(await tablet.data.welcome.due()).toBe('unsure')
    await tablet.settle()
    expect(await tablet.data.welcome.open()).toMatchObject({
      step: 'goal',
      areas: ['health', 'career'],
    })

    await phone.data.welcome.saveGoal('run', 'health', 'habit')
    await phone.settle()
    const laptop = await TestDevice.start(server, user)
    await laptop.settle()
    expect(await laptop.data.welcome.due()).toBe('used')

    await phone.data.welcome.finish()
    await phone.settle()
    await laptop.settle()
    expect(await laptop.data.welcome.due()).toBe('no')
  })

  it('starts without the first sync, survives a restart, and sends everything later', async () => {
    const server = fakeServer()
    const user = await server.newUser()
    const phone = await TestDevice.start(server, user)
    phone.online = false
    await phone.sync.now()
    expect(await phone.data.todayReady()).toBe(false)
    await phone.data.welcome.startAnyway()
    expect(await phone.data.todayReady()).toBe(true)
    expect(await phone.data.welcome.due()).toBe('yes')
    await phone.data.welcome.saveGoal('run', 'health', 'habit')
    await phone.restart()
    expect(await phone.data.welcome.open()).toMatchObject({ step: 'habit' })
    const { habit } = await phone.data.welcome.saveHabit(walk, steps)
    await phone.data.habits.tick(habit.id ?? '')
    await phone.data.welcome.finish()
    phone.online = true
    await phone.settle()
    expect(phone.sync.status().problems).toEqual([])
    expect(await server.rows(user, 'goals')).toHaveLength(1)
    expect(await server.rows(user, 'habit_logs')).toHaveLength(1)
    expect((await server.rows(user, 'profiles'))[0]?.onboarding_done_at).toBeTruthy()
  })
})
