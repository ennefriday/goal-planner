/** What sync has to get right (docs/SYNC.md). Runs against the fake server, and against the real SQL. */
import { addDays } from '@goalwren/domain'
import { beforeEach, describe, expect, it } from 'vitest'
import { retryFailed } from '../outbox'
import { expectSame, moment, TestDevice, type TestServer } from './harness'

const DAY = 86_400_000
const text = (words: string) => ({
  title: null,
  body: { type: 'doc', content: [{ type: 'text', text: words }] },
  plainText: words,
})

export function syncScenarios(getServer: () => TestServer) {
  let server: TestServer
  let user: string
  let phone: TestDevice
  let laptop: TestDevice

  beforeEach(async () => {
    server = getServer()
    user = await server.newUser()
    phone = await TestDevice.start(server, user)
    laptop = await TestDevice.start(server, user)
    await phone.settle()
    await laptop.settle()
  })

  /** Both devices send what they have, and fetch what the other sent. */
  const settleAll = async (...devices: TestDevice[]) => {
    const all = devices.length ? devices : [phone, laptop]
    for (const device of [...all, ...all]) await device.settle()
    await expectSame(server, user, all)
  }

  /** A task that both devices have. */
  const sharedTask = async (title = 'Buy shoes') => {
    const id = await phone.data.tasks.create({ title })
    await settleAll()
    await moment()
    return id
  }
  const taskOn = async (device: TestDevice, id: string) => (await device.data.tasks.get(id))?.task

  describe('the nine cases of docs/SYNC.md', () => {
    it('1. sending the same batch twice changes nothing the second time', async () => {
      const id = await phone.data.tasks.create({ title: 'Once' })
      phone.loseAnswers = 1
      await phone.sync.now()
      expect(phone.sync.status()).toMatchObject({ failing: true, waiting: 2 })
      const before = await server.rows(user, 'tasks')
      expect(before).toHaveLength(1)

      await phone.settle()
      expect(phone.sent[1]).toEqual(phone.sent[0])
      expect(await server.rows(user, 'tasks')).toEqual(before)
      expect((await taskOn(phone, id))?.title).toBe('Once')
      await settleAll()
    })

    it('2. two offline devices edit different fields: both survive', async () => {
      const id = await sharedTask()
      await phone.data.tasks.update(id, { title: 'Buy running shoes' })
      await laptop.data.tasks.update(id, { dueDate: '2027-01-05' })
      await settleAll()
      expect(await taskOn(phone, id)).toMatchObject({
        title: 'Buy running shoes',
        dueDate: '2027-01-05',
      })
    })

    it('3. two offline devices edit the same field: the later one wins on both', async () => {
      const id = await sharedTask()
      await phone.data.tasks.update(id, { title: 'Earlier' })
      await moment()
      await laptop.data.tasks.update(id, { title: 'Later' })
      // The later edit arrives first, so the earlier one has to give way on its own device.
      await laptop.settle()
      await phone.settle()
      await settleAll()
      expect((await taskOn(phone, id))?.title).toBe('Later')
    })

    it('3. for the colour of a goal, beside another field that an app without it changed', async () => {
      const id = await phone.data.goals.create({ title: 'Run', color: 'health' })
      await settleAll()
      await phone.data.goals.update(id, { color: 'mental' })
      await moment()
      await laptop.data.goals.update(id, { title: 'Run far' })
      await laptop.settle()
      await settleAll()
      for (const { data } of [phone, laptop]) {
        expect((await data.goals.get(id))?.goal).toMatchObject({
          title: 'Run far',
          color: 'mental',
        })
      }
      await phone.data.goals.update(id, { color: 'career' })
      await moment()
      await laptop.data.goals.update(id, { color: null })
      await laptop.settle()
      await settleAll()
      for (const { data } of [phone, laptop]) {
        expect((await data.goals.get(id))?.goal.color).toBeNull()
      }
    })

    it('4. two offline devices edit one journal text: both versions exist, once', async () => {
      const id = await phone.data.journal.create(text('Start'))
      await settleAll()
      const base = (await laptop.data.journal.get(id))?.entry.textChangeId ?? null
      await phone.data.journal.saveText(id, text('From the phone'), base)
      await moment()
      await laptop.data.journal.saveText(id, text('From the laptop'), base)
      phone.loseAnswers = 1
      await phone.sync.now()
      laptop.loseAnswers = 1
      await laptop.sync.now()
      await settleAll()
      const { days } = await phone.data.journal.days()
      const entries = days.flatMap((day) => day.entries)
      expect(entries.map(({ entry }) => entry.plainText).sort()).toEqual([
        'From the laptop',
        'From the phone',
      ])
      expect((await phone.data.journal.get(id))?.entry.plainText).toBe('From the laptop')
      expect((await phone.data.journal.versions(id)).map((entry) => entry.plainText)).toEqual([
        'From the laptop',
        'From the phone',
      ])
    })

    it('5. two offline devices tick the same habit and day: one log', async () => {
      const id = await phone.data.habits.create({ name: 'Read', schedule: { type: 'daily' } })
      await settleAll()
      await phone.data.habits.tick(id)
      await laptop.data.habits.tick(id)
      await settleAll()
      expect(await server.rows(user, 'habit_logs')).toHaveLength(1)
      expect((await phone.data.habits.get(id))?.streak?.current).toBe(1)
    })

    it('6. the connection drops halfway: nothing is lost or doubled', async () => {
      for (let n = 0; n < 30; n++) await phone.data.tasks.create({ title: `Task ${n}` })
      phone.loseAnswers = 1
      await phone.sync.now()
      phone.pagesLeft = 0
      await phone.sync.now()
      phone.pagesLeft = Number.POSITIVE_INFINITY

      laptop.pageSize = 7
      laptop.pagesLeft = 3
      await laptop.sync.now()
      expect(laptop.sync.status().failing).toBe(true)
      const partly = (await laptop.rows('tasks')).length
      expect(partly).toBeGreaterThan(0)
      expect(partly).toBeLessThan(30)
      laptop.pagesLeft = Number.POSITIVE_INFINITY
      await settleAll()
      expect(await laptop.data.tasks.list()).toHaveLength(30)
    })

    it('7. one bad change is set aside with what needs it, and the others still sync', async () => {
      const bad = await phone.store.write((w) => w.create('tasks', { title: 'Bad', priority: 9 }))
      await phone.data.tasks.addChecklistItem(bad, { title: 'Needs the bad task' })
      await phone.data.tasks.update(bad, { notes: 'Also waits' })
      const good = await phone.data.tasks.create({ title: 'Good' })
      await phone.settle()
      expect(phone.sync.status()).toMatchObject({
        waiting: 1,
        problems: [{ table: 'tasks', rowId: bad, code: 'bad_value', field: 'priority' }],
      })
      expect((await server.rows(user, 'tasks')).map((row) => row.id)).toEqual([good])

      // Trying again without a repair changes nothing.
      await phone.sync.retry()
      expect(phone.sync.status().problems).toHaveLength(1)
      // The user's own correction repairs it, and what waited follows.
      await phone.data.tasks.update(bad, { priority: 3 })
      await phone.settle()
      expect(phone.sync.status()).toMatchObject({ waiting: 0, problems: [] })
      await settleAll()
      expect(await taskOn(laptop, bad)).toMatchObject({ title: 'Bad', notes: 'Also waits' })
    })

    it("8. a device with its clock a day ahead can't win every conflict", async () => {
      const id = await sharedTask()
      phone.ahead = DAY
      await phone.data.tasks.update(id, { title: 'Earlier, by a fast clock' })
      await moment()
      await laptop.data.tasks.update(id, { title: 'Later, by a good clock' })
      await laptop.settle()
      await settleAll()
      expect((await taskOn(phone, id))?.title).toBe('Later, by a good clock')

      // Once it knows, it stamps right from the start. It doesn't lose either.
      await moment()
      await laptop.data.tasks.update(id, { title: 'Earlier' })
      await moment()
      await phone.data.tasks.update(id, { title: 'Later, by the fast clock' })
      await settleAll()
      expect((await taskOn(laptop, id))?.title).toBe('Later, by the fast clock')
    })

    it('9. signing out and in as someone else: no data crosses over', async () => {
      await phone.data.tasks.create({ title: 'Mine' })
      expect(await phone.sync.signOut()).toEqual({ signedOut: false, unsent: 2 })
      await phone.settle()
      expect(await phone.sync.signOut()).toEqual({ signedOut: true, unsent: 0 })

      const other = await server.newUser()
      const same = await phone.signInAs(server, other)
      await same.settle()
      expect(await same.data.tasks.list()).toEqual([])
      await same.data.tasks.create({ title: 'Theirs' })
      await same.settle()
      expect((await server.rows(user, 'tasks')).map((row) => row.title)).toEqual(['Mine'])
      expect((await server.rows(other, 'tasks')).map((row) => row.title)).toEqual(['Theirs'])
    })
  })

  describe('crashes', () => {
    it('between saving and sending: the change is sent after the restart', async () => {
      await phone.data.tasks.create({ title: 'Saved' })
      await phone.restart()
      await settleAll()
      expect((await laptop.data.tasks.list()).map(({ task }) => task.title)).toEqual(['Saved'])
    })

    it('between the answer and the cleanup: the repeat changes nothing', async () => {
      const id = await sharedTask()
      await phone.data.tasks.update(id, { title: 'New name' })
      phone.loseAnswers = 1
      await phone.sync.now()
      await phone.restart()
      // Another device edits before the repeat arrives. The repeat must not win over it.
      await laptop.settle()
      await moment()
      await laptop.data.tasks.update(id, { title: 'Newer name' })
      await laptop.settle()
      await settleAll()
      expect((await taskOn(phone, id))?.title).toBe('Newer name')
    })

    it('an edit after a lost answer becomes a change of its own', async () => {
      const id = await sharedTask()
      await phone.data.tasks.update(id, { title: 'One' })
      phone.loseAnswers = 1
      await phone.sync.now()
      await phone.data.tasks.update(id, { title: 'Two' })
      await phone.settle()
      expect(phone.sent.at(-1)?.map((change) => change.fields)).toEqual([
        { title: 'One' },
        { title: 'Two' },
      ])
      await settleAll()
      expect((await taskOn(laptop, id))?.title).toBe('Two')
    })
  })

  it('a change made while a sync runs is kept, and shown throughout', async () => {
    const id = await sharedTask()
    await phone.data.tasks.update(id, { title: 'First' })
    const titles: (string | undefined)[] = []
    phone.during = async () => {
      if (titles.length === 0) await phone.data.tasks.update(id, { title: 'Second' })
      titles.push((await taskOn(phone, id))?.title)
    }
    await phone.settle()
    phone.during = undefined
    expect((await taskOn(phone, id))?.title).toBe('Second')
    expect(new Set(titles)).toEqual(new Set(['Second']))
    await settleAll()
    expect((await taskOn(laptop, id))?.title).toBe('Second')
  })

  it('every kind of row is accepted by the server and comes back the same', async () => {
    const { data } = phone
    const today = await data.today()
    await data.profile.update({ displayName: 'Ada', dayEndsAt: 60, timeZone: 'Africa/Lagos' })
    await data.notificationSettings.update('all', { quietFrom: '22:00', quietTo: '06:00' })
    await data.notificationSettings.update('habits', { followUps: 2, channels: ['push'] })
    const area = await data.categories.create({ name: 'Music', icon: 'music', color: 'mental' })
    const goal = await data.goals.create({
      title: 'Play a song 🎵',
      why: 'For joy',
      categoryId: area,
      color: 'personal',
      progressMode: 'number',
      numberTarget: 10,
      targetDate: addDays(today, 90),
    })
    await data.goals.addUpdate(goal, { value: 2.5, note: 'Good start' })
    const plan = await data.plans.create({ title: 'Lessons', parent: { type: 'goals', id: goal } })
    const milestone = await data.milestones.create({
      title: 'First piece',
      parent: { type: 'plans', id: plan },
    })
    const task = await data.tasks.create({
      title: 'Find a teacher',
      parent: { type: 'milestones', id: milestone },
      dueDate: today,
      dueTime: '09:30',
      remind: 'chosen',
      reminderAt: '2027-01-01T08:00:00+01:00',
      priority: 2,
      durationMin: 30,
    })
    await data.tasks.addChecklistItem(task, { title: 'Ask Bola' })
    await data.tasks.complete(task)
    await data.milestones.setStatus(milestone, 'completed')
    const practise = await data.habits.create({
      name: 'Practise',
      kind: 'amount',
      unit: 'minutes',
      step: 2.5,
      targetAmount: 20,
      schedule: { type: 'every_n_days', everyNDays: 2 },
      times: [{ time: '18:00', followUps: 1 }, { time: '07:15' }],
      parent: { type: 'tasks', id: task },
    })
    await data.habits.setAmount(practise, 12.5)
    const stretch = await data.habits.create({
      name: 'Stretch',
      icon: 'dumbbell',
      schedule: { type: 'weekdays', weekdays: [1, 3, 5] },
    })
    await data.habits.pause(stretch)
    await data.habits.resume(stretch)
    const routine = await data.routines.create(
      { name: 'Evening', schedule: { type: 'weekly', timesPerPeriod: 3 }, time: '21:00' },
      [{ habitId: practise }, { title: 'Dim the lights' }],
    )
    const [first, second] = (await data.routines.get(routine))?.steps ?? []
    await data.routines.markStep(routine, first?.id ?? '', 'done')
    await data.routines.markStep(routine, second?.id ?? '', 'skipped')
    expect((await data.routines.get(routine))?.complete).toBe(true)
    await data.checkIns.saveMorning({ topTaskIds: [task] })
    await data.checkIns.saveEvening({ mood: 4, win: 'Played', improve: 'Sleep earlier' })
    const tag = await data.journal.createTag('music')
    await data.journal.create({ ...text('Good day'), goalId: goal, mood: 5 }, [tag])
    await data.goals.setStatus(goal, 'completed')

    await phone.settle()
    expect(phone.sync.status().problems).toEqual([])
    await settleAll()
    const filled = [
      'badges_earned',
      'activity',
      'goal_progress_days',
      'journal_entry_tags',
    ] as const
    for (const table of filled) expect(await laptop.rows(table), table).not.toEqual([])
    expect((await laptop.data.badges.list()).map((badge) => badge.key).sort()).toEqual([
      'first_goal',
      'first_goal_completed',
      'first_habit',
      'first_milestone',
    ])
  })

  describe('schedules stay complete', () => {
    it('every change of type brings its details, also when edits were joined', async () => {
      const id = await phone.data.habits.create({
        name: 'Run',
        schedule: { type: 'weekly', timesPerPeriod: 3 },
      })
      await phone.data.habits.changeSchedule(id, { schedule: { type: 'daily' } })
      await phone.data.habits.changeSchedule(id, {
        schedule: { type: 'monthly', timesPerPeriod: 3 },
      })
      await phone.settle()
      await phone.data.habits.changeSchedule(id, {
        schedule: { type: 'weekly', timesPerPeriod: 3 },
      })
      await phone.data.habits.changeSchedule(id, {
        schedule: { type: 'every_n_days', everyNDays: 3 },
      })
      await phone.settle()
      expect(phone.sync.status().problems).toEqual([])
      // Both change the same day's schedule offline. The later type wins with its own details.
      await phone.data.habits.changeSchedule(id, {
        schedule: { type: 'weekdays', weekdays: [6, 0] },
      })
      await moment()
      await laptop.settle()
      await laptop.data.habits.changeSchedule(id, {
        schedule: { type: 'monthly', timesPerPeriod: 3 },
      })
      await settleAll()
      expect((await phone.data.habits.get(id))?.schedule).toEqual({
        type: 'monthly',
        timesPerPeriod: 3,
      })
      for (const change of phone.sent.flat()) {
        const { type, ...details } = change.fields
        if (change.table !== 'habit_schedules') continue
        const needs = {
          daily: [],
          weekdays: ['weekdays'],
          weekly: ['times_per_period'],
          monthly: ['times_per_period'],
          every_n_days: ['every_n_days', 'anchor_on'],
        }[String(type)]
        const kinds = ['weekdays', 'times_per_period', 'every_n_days', 'anchor_on']
        expect(kinds.filter((kind) => details[kind] != null).sort()).toEqual(needs?.sort())
      }
    })

    it('a routine changes type with its details', async () => {
      const id = await phone.data.routines.create({ name: 'Morning' })
      await settleAll()
      await phone.data.routines.update(id, { schedule: { type: 'every_n_days', everyNDays: 2 } })
      await phone.settle()
      await phone.data.routines.update(id, { schedule: { type: 'weekly', timesPerPeriod: 2 } })
      await settleAll()
      expect((await laptop.rows('routines'))[0]).toMatchObject({
        type: 'weekly',
        timesPerPeriod: 2,
        everyNDays: null,
        anchorOn: null,
      })
    })

    it('ending on one device while the other resumes leaves a whole habit', async () => {
      const id = await phone.data.habits.create({ name: 'Swim', schedule: { type: 'daily' } })
      await phone.data.habits.pause(id)
      await settleAll()
      await phone.data.habits.end(id)
      await moment()
      await laptop.data.habits.resume(id)
      await settleAll()
      expect((await phone.data.habits.get(id))?.habit).toMatchObject({
        status: 'active',
        endedOn: null,
      })
    })
  })

  it('moving an item to different parents on two devices leaves it with one', async () => {
    const goal = await phone.data.goals.create({ title: 'Goal' })
    const plan = await phone.data.plans.create({ title: 'Plan' })
    const id = await sharedTask()
    await phone.data.tasks.update(id, { parent: { type: 'goals', id: goal } })
    await moment()
    await laptop.data.tasks.update(id, { parent: { type: 'plans', id: plan } })
    await laptop.settle()
    await settleAll()
    expect(await taskOn(phone, id)).toMatchObject({ goalId: null, planId: plan })
  })

  it('text the database cannot hold is cleaned instead of blocking everything', async () => {
    const cut = '👍'.slice(0, 1)
    const id = await phone.data.tasks.create({ title: `Cut ${cut}`, notes: 'zero\0byte' })
    await phone.data.journal.create(text(`Half ${cut}`))
    await settleAll()
    expect(await taskOn(laptop, id)).toMatchObject({ title: 'Cut', notes: 'zerobyte' })
  })

  it('an unreadable change is found by halving, and the rest goes through', async () => {
    for (let n = 0; n < 9; n++) await phone.data.tasks.create({ title: `Task ${n}` })
    // Past every check of this package, as a bug could do it.
    await phone.store.db.outbox.toCollection().modify((entry) => {
      if (entry.change.fields.title === 'Task 5') entry.change.fields.title = 'half \ud83d'
    })
    await phone.settle()
    expect(phone.sync.status().problems.map((problem) => problem.code)).toEqual(['refused'])
    expect(await server.rows(user, 'tasks')).toHaveLength(8)
  })

  it('more changes than fit in one call go in several', async () => {
    await phone.store.write(async (writer) => {
      for (let n = 0; n < 1100; n++) await writer.create('tags', { name: `Tag ${n}` })
    })
    await phone.settle()
    expect(phone.sent.map((changes) => changes.length)).toEqual([500, 500, 100])
    await settleAll()
  })

  it('trash and restore travel as one, and an edit elsewhere brings an item back', async () => {
    const goal = await phone.data.goals.create({ title: 'Goal' })
    const parent = { type: 'goals', id: goal } as const
    await phone.data.plans.create({ title: 'Plan', parent })
    const task = await phone.data.tasks.create({ title: 'Task', parent })
    await settleAll()
    await phone.data.goals.trash(goal)
    await settleAll()
    expect(await laptop.data.trash.list()).toMatchObject([{ table: 'goals', id: goal, with: 1 }])
    expect((await laptop.data.tasks.get(task))?.goal).toBeNull()
    await laptop.data.trash.restore('goals', goal)
    await settleAll()
    expect(await phone.data.trash.list()).toEqual([])
    expect(await phone.data.plans.list(goal)).toHaveLength(1)

    await phone.data.tasks.trash(task)
    await moment()
    await laptop.data.tasks.update(task, { title: 'Still needed' })
    await settleAll()
    expect((await taskOn(phone, task))?.title).toBe('Still needed')
  })

  it('refused changes survive a restart and can be sent later', async () => {
    const bad = await phone.store.write((w) => w.create('tasks', { title: 'Bad', priority: 9 }))
    await phone.settle()
    await phone.restart()
    await phone.settle()
    expect(phone.sync.status().problems).toHaveLength(1)
    // As when a newer server accepts what an older one refused.
    await phone.store.db.outbox.toCollection().modify((entry) => {
      if (entry.rowId === bad) entry.change.fields.priority = 1
    })
    await retryFailed(phone.store.db)
    await phone.settle()
    expect(phone.sync.status().problems).toEqual([])
  })

  describe('giving up a refused change', () => {
    it('puts the row back to what the server has, and keeps the good edits', async () => {
      const id = await sharedTask()
      await phone.store.write((w) => w.save('tasks', id, { priority: 9 }))
      await moment()
      await phone.data.tasks.update(id, { notes: 'Good' })
      await phone.settle()
      const [problem] = phone.sync.status().problems
      expect(problem).toMatchObject({ rowId: id, name: 'Buy shoes', isNew: false })
      expect((await taskOn(phone, id))?.priority).toBe(9)

      await phone.sync.discard('tasks', id)
      expect(await taskOn(phone, id)).toMatchObject({ priority: null, notes: 'Good' })
      await settleAll()
      expect(phone.sync.status()).toMatchObject({ waiting: 0, problems: [] })
      expect(await taskOn(laptop, id)).toMatchObject({ priority: null, notes: 'Good' })
    })

    it('removes a row the server never got, with everything that waits for it, and nothing else', async () => {
      const known = await sharedTask('Known')
      const habit = await phone.data.habits.create({ name: 'Read', schedule: { type: 'daily' } })
      const bad = await phone.store.write((w) => w.create('tasks', { title: 'Bad', priority: 9 }))
      await phone.data.tasks.addChecklistItem(bad, { title: 'Goes too' })
      // An item the server has, moved under the one it never got.
      await phone.data.habits.update(habit, { parent: { type: 'tasks', id: bad } })
      await phone.data.tasks.update(bad, { notes: 'Goes too' })
      await phone.data.tasks.update(known, { notes: 'Stays' })
      await phone.settle()
      expect(phone.sync.status().problems).toMatchObject([{ rowId: bad, isNew: true }])

      await phone.sync.discard('tasks', bad)
      expect(await taskOn(phone, bad)).toBeUndefined()
      expect(await phone.rows('checklist_items')).toEqual([])
      await settleAll()
      expect(phone.sync.status()).toMatchObject({ waiting: 0, problems: [] })
      expect((await taskOn(laptop, known))?.notes).toBe('Stays')
      expect((await laptop.data.habits.get(habit))?.habit).toMatchObject({ taskId: null })
    })

    it('leaves another refused change alone', async () => {
      const [one, two] = await phone.store.write(async (w) => [
        await w.create('tasks', { title: 'One', priority: 9 }),
        await w.create('tasks', { title: 'Two', priority: 9 }),
      ])
      await phone.settle()
      expect(phone.sync.status().problems).toHaveLength(2)
      await phone.sync.discard('tasks', one ?? '')
      await phone.settle()
      expect(phone.sync.status().problems).toMatchObject([{ rowId: two }])
      expect((await taskOn(phone, two ?? ''))?.title).toBe('Two')
    })
  })

  describe('a full account', () => {
    const long = 'word '.repeat(3000)
    /** Everything both devices have, with a long task that can make room, and none left. */
    const fill = async () => {
      const small = await phone.data.tasks.create({ title: 'Small' })
      const big = await phone.data.tasks.create({ title: 'Big', notes: long })
      await settleAll()
      await server.leaveRoom(user, 0)
      return { small, big }
    }

    it('keeps what is new here, and everything else still syncs', async () => {
      const { small } = await fill()
      const late = await phone.data.tasks.create({ title: 'Late' })
      await phone.data.tasks.addChecklistItem(late, { title: 'Under it' })
      await phone.data.tasks.update(small, { title: 'Renamed' })
      await phone.settle()
      expect(phone.sync.status()).toMatchObject({ full: true, problems: [], failing: false })
      expect(phone.sync.status().waiting).toBeGreaterThan(1)
      expect(phone.sync.status().room?.used).toBeGreaterThan(phone.sync.status().room?.limit ?? 0)
      await laptop.settle()
      expect((await taskOn(laptop, small))?.title).toBe('Renamed')
      expect(await taskOn(laptop, late)).toBeUndefined()

      await phone.restart()
      await phone.settle()
      expect((await taskOn(phone, late))?.title).toBe('Late')
      expect(phone.sync.status()).toMatchObject({ full: true, problems: [] })
      expect(await phone.sync.signOut()).toMatchObject({ signedOut: false })
    })

    it('sends it by itself once there is room, also when another device made it', async () => {
      const { big } = await fill()
      const late = await phone.data.tasks.create({ title: 'Late' })
      await phone.settle()
      const tries = phone.sent.length
      await phone.settle()
      expect(phone.sent).toHaveLength(tries)

      await laptop.data.tasks.update(big, { notes: null })
      await laptop.settle()
      await phone.settle()
      await phone.settle()
      expect(phone.sync.status()).toMatchObject({ full: false, waiting: 0, problems: [] })
      await settleAll()
      expect((await taskOn(laptop, late))?.title).toBe('Late')
    })

    it('has room again after the trash is emptied, and sends what waited', async () => {
      const { big, small } = await fill()
      const late = await phone.data.tasks.create({ title: 'Late' })
      const never = await phone.data.tasks.create({ title: 'Never sent' })
      await phone.data.tasks.trash(never)
      await phone.data.tasks.trash(big)
      expect(await phone.sync.emptyTrash()).toBe(true)
      expect(await phone.data.trash.list()).toEqual([])
      expect(await taskOn(phone, never)).toBeUndefined()
      await settleAll()
      expect(phone.sync.status()).toMatchObject({ full: false, waiting: 0, problems: [] })
      expect((await taskOn(laptop, late))?.title).toBe('Late')
      expect((await taskOn(laptop, small))?.title).toBe('Small')
      expect(await laptop.data.trash.list()).toEqual([])
    })
  })

  it('emptying the trash leaves what belonged to a goal, and needs a connection', async () => {
    const goal = await phone.data.goals.create({ title: 'Goal' })
    const task = await phone.data.tasks.create({
      title: 'Task',
      parent: { type: 'goals', id: goal },
    })
    await phone.data.goals.trash(goal)
    phone.online = false
    expect(await phone.sync.emptyTrash()).toBe(false)
    expect(await phone.data.trash.list()).toHaveLength(1)
    phone.online = true
    expect(await phone.sync.emptyTrash()).toBe(true)
    await settleAll()
    for (const device of [phone, laptop]) {
      expect(await device.data.trash.list()).toEqual([])
      expect(await taskOn(device, task)).toMatchObject({ title: 'Task', goalId: null })
    }
  })

  it('a new device gets everything, Today first, and says how far it is', async () => {
    const id = await phone.data.habits.create({ name: 'Read', schedule: { type: 'daily' } })
    await phone.data.habits.tick(id)
    for (let n = 0; n < 40; n++) await phone.data.tasks.create({ title: `Task ${n}` })
    await phone.settle()

    const tablet = await TestDevice.start(server, user)
    tablet.pageSize = 20
    const seen: { done: number; total: number; habits: number }[] = []
    tablet.during = async () => {
      const { download } = tablet.sync.status()
      const today = await tablet.data.day(await tablet.data.today())
      if (!download?.todayReady) return
      const [habit] = today.habits
      expect(habit).toMatchObject({ state: 'done', streak: null })
      seen.push({ done: download.done, total: download.total, habits: today.habits.length })
    }
    await tablet.settle()
    tablet.during = undefined
    expect(seen.length).toBeGreaterThan(2)
    expect(seen.every(({ habits }) => habits === 1)).toBe(true)
    expect(seen.map(({ done }) => done)).toEqual(
      seen.map(({ done }) => done).toSorted((a, b) => a - b),
    )
    expect(new Set(seen.map(({ total }) => total)).size).toBe(1)
    const plan = await tablet.data.day(await tablet.data.today())
    expect(plan.habits[0]?.streak?.current).toBe(1)
    await settleAll(phone, tablet)
  })
}
