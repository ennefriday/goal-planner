// biome-ignore-all lint: a tool, not a test. The one made-up life that every photograph of the films shows.
// It grew out of the life in e2e/landing/shots.spec.ts, which is left as it is.
import { fixedId } from '../../../../packages/data/src/ids'
import type { FakeSupabase } from '../fake-supabase'
import { daysAgo, habitId, TODAY } from '../habits/open'

export { daysAgo, habitId, TODAY }

const AREAS = [
  ['Health and fitness', 'heart-pulse', 'health'],
  ['Education', 'graduation-cap', 'education'],
  ['Career', 'briefcase', 'career'],
  ['Business', 'store', 'business'],
  ['Financial', 'wallet', 'financial'],
  ['Relationships', 'users', 'relationships'],
  ['Spiritual', 'flame', 'spiritual'],
  ['Mental', 'brain', 'mental'],
  ['Personal', 'user', 'personal'],
  ['Others', 'shapes', 'others'],
  ['Garden', 'sprout', 'financial'],
] as const

/** Name, area, time, share of older days done, days in a row up to yesterday, and more. */
const HABITS: [string, number, string, number, number, Record<string, unknown>?][] = [
  ['Wake up', 8, '06:00', 0.93, 41],
  ['Drink water', 0, '06:15', 0.9, 23],
  ['Read 20 minutes', 1, '07:30', 0.8, 12],
  ['Pray', 6, '12:00', 0.94, 34],
  ['Run', 0, '18:00', 0.86, 8, { type: 'weekdays', weekdays: [1, 3, 5] }],
  ['Call Mum', 5, '19:00', 0.7, 4],
  ['Write down what I spend', 4, '20:30', 0.76, 16],
]

/** Ids that are the same every time, so that two pictures of one thing are the same too. */
const id = (kind: number, n: number) =>
  `00000000-0000-4000-b${String(kind).padStart(3, '0')}-${String(n).padStart(12, '0')}`
export const areaId = (n: number) => id(1, n)
export const goals = {
  run: habitId(900),
  exam: id(2, 2),
  house: id(2, 3),
  home: id(2, 4),
  garden: id(2, 5),
  done: id(2, 6),
}
export const planId = id(3, 1)
export const milestones = { three: id(4, 1), five: id(4, 2), eight: id(4, 3), race: id(4, 4) }
export const tasks = {
  shoes: id(5, 1),
  library: id(5, 2),
  algebra: id(5, 3),
  dentist: id(5, 4),
  signup: id(5, 5),
  seedlings: id(5, 6),
  club: id(5, 7),
  long: id(5, 8),
  six: id(5, 9),
  seven: id(5, 10),
}
export const routineId = id(6, 1)
export const entryId = (n: number) => id(7, n)
export const AT = {
  /** When the things that have been there for a while were made. */
  old: `${daysAgo(30)}T08:00:00Z`,
  early: `${TODAY}T04:00:00Z`,
}

export type Life = {
  /** How many of the seven habits are done today, from the top. */
  done?: number
  /** Glasses of water today. Left out, it goes by `done`. */
  water?: number
  /** Everything due today is done, and the routine too. */
  all?: boolean
  /** Badges to leave unearned. */
  unearned?: string[]
  /** Days in a row up to yesterday, by the habit's name. */
  streaks?: Record<string, number>
  /** When the bell was last opened. Left out, there is no dot. */
  seen?: string
  /** No check-ins at all. */
  noCheckIns?: boolean
}

export type Add = (
  table: any,
  fields: Record<string, unknown>,
  rowId?: string,
  at?: string,
) => string

/** Collects changes and saves them in one go, as another device would have sent them. */
export function batch(server: FakeSupabase, me: { id: string }) {
  const changes: any[] = []
  const add: Add = (table, fields, row_id = crypto.randomUUID(), edited_at = AT.old) => {
    changes.push({ id: crypto.randomUUID(), table, row_id, edited_at, fields })
    return row_id
  }
  const save = () => {
    const answer = server.data.apply(me.id, changes.splice(0))
    if (!answer.ok) throw new Error(JSON.stringify(answer.failed.slice(0, 5)))
  }
  return { add, save }
}

export const doc = (...content: object[]) => ({ type: 'doc', content })
const words = (text: string) => [{ type: 'text', text }]
export const p = (text: string) => ({ type: 'paragraph', content: words(text) })
export const h = (text: string) => ({ type: 'heading', attrs: { level: 2 }, content: words(text) })
export const quote = (text: string) => ({ type: 'blockquote', content: [p(text)] })
export const checks = (...items: [string, boolean][]) => ({
  type: 'taskList',
  content: items.map(([text, checked]) => ({
    type: 'taskItem',
    attrs: { checked },
    content: [p(text)],
  })),
})

export function entry(
  add: Add,
  n: number,
  fields: {
    ago: number
    title: string
    text: string
    mood?: number
    kind?: string
    goal?: string
    body?: object
    tags?: string[]
  },
) {
  const { ago, title, text, mood = null, kind = 'daily', goal, body, tags = [] } = fields
  const row = add(
    'journal_entries',
    {
      day: daysAgo(ago),
      kind,
      title,
      mood,
      goal_id: goal,
      plain_text: text,
      body: body ?? doc(p(text)),
    },
    entryId(n),
    `${daysAgo(ago)}T0${ago === 0 ? 4 : 7}:30:00Z`,
  )
  for (const name of tags) {
    const tag = TAGS.indexOf(name) + 1
    add('tags', { name }, id(8, tag))
    add(
      'journal_entry_tags',
      { entry_id: row, tag_id: id(8, tag) },
      fixedId('journal_entry_tags', row, id(8, tag)),
    )
  }
}
const TAGS = ['running', 'patience', 'grateful', 'family']

const CHORES = [
  'Water the plants',
  'Pay the electricity bill',
  'Return the books',
  'Clean the kitchen',
  'Reply to the letter',
  'Fix the bicycle light',
  'Sort old papers',
  'Buy vegetables',
  'Charge the lamp',
  'Wash the sheets',
  'Plan the week',
  'Update my CV',
  'Practise fractions',
  'Call the plumber',
  'Tidy my desk',
]

export const EARNED: [key: string, ago: number, name?: string][] = [
  ['first_habit', 200, 'Wake up'],
  ['first_goal', 96, 'Run 10 km'],
  ['check_ins_7', 190],
  ['streak_days_7', 180, 'Pray'],
  ['check_ins_30', 150],
  ['first_full_week', 60],
  ['first_milestone', 20, 'Run 3 km without stopping'],
  ['streak_days_30', 1, 'Wake up'],
]

export function life(server: FakeSupabase, me: { id: string }, options: Life = {}) {
  const {
    done = 0,
    all = false,
    unearned = [],
    streaks = {},
    seen = '2027-02-01T00:00:00Z',
  } = options
  const water = options.water ?? (done > 1 || all ? 8 : 0)
  const { add, save } = batch(server, me)
  let at = 11
  const roll = () => (at = (at * 1_103_515_245 + 12_345) % 2_147_483_648) / 2_147_483_648
  add(
    'profiles',
    { display_name: 'Ada', news_seen_at: seen, time_zone: 'Africa/Lagos' },
    me.id,
    new Date().toISOString(),
  )
  const areas = AREAS.map(([name, icon, color], sort) =>
    add('categories', { name, icon, color, sort, is_default: sort < 10 }, areaId(sort)),
  )
  const goal = (row: string, fields: Record<string, unknown>) =>
    add('goals', { status: 'in_progress', ...fields }, row)
  goal(goals.run, {
    title: 'Run 10 km',
    why: 'To finish the city race with my sister',
    notes: 'Slow is fine. Three runs a week, and rest on Sundays after the long one.',
    category_id: areas[0],
    start_date: daysAgo(96),
    target_date: '2027-03-14',
    sort: 0,
  })
  goal(goals.exam, {
    title: 'Pass my exam',
    category_id: areas[1],
    start_date: daysAgo(70),
    target_date: '2027-04-20',
    sort: 1,
  })
  goal(goals.house, {
    title: 'Save for a house',
    category_id: areas[4],
    progress_mode: 'number',
    number_start: 0,
    number_target: 500000,
    number_unit: 'naira',
    sort: 2,
  })
  for (const [ago, value] of [
    [150, 40000],
    [112, 68000],
    [80, 95000],
    [49, 128000],
    [21, 150000],
    [4, 175000],
  ]) {
    add(
      'goal_updates',
      { goal_id: goals.house, value, day: daysAgo(ago!) },
      undefined,
      `${daysAgo(ago!)}T10:00:00Z`,
    )
  }
  goal(goals.home, {
    title: 'Call home more often',
    category_id: areas[5],
    color: 'mental',
    progress_mode: 'manual',
    manual_progress: 60,
    sort: 3,
  })
  goal(goals.garden, {
    title: 'Grow my own vegetables',
    category_id: areas[10],
    start_date: daysAgo(40),
    target_date: daysAgo(-7),
    sort: 4,
  })

  const line = (goal_id: string, points: [number, number][]) => {
    for (const [ago, percent] of points) {
      const day = daysAgo(ago)
      add(
        'goal_progress_days',
        { goal_id, day, percent },
        fixedId('goal_progress_days', goal_id, day),
      )
    }
  }
  line(goals.run, [
    [90, 0],
    [75, 8],
    [60, 12],
    [45, 20],
    [33, 24],
    [20, 31],
    [12, 38],
    [6, 40],
    [2, 53],
  ])
  line(goals.exam, [
    [60, 5],
    [42, 10],
    [25, 17],
    [8, 25],
  ])
  line(goals.house, [
    [112, 14],
    [80, 19],
    [49, 26],
    [21, 30],
    [4, 35],
  ])
  line(goals.home, [
    [40, 30],
    [20, 45],
    [5, 60],
  ])
  line(goals.garden, [
    [30, 10],
    [15, 30],
    [3, 50],
  ])

  add(
    'plans',
    {
      goal_id: goals.run,
      title: 'Train for the race',
      notes: 'Add one kilometre every few weeks. Never two hard days in a row.',
      status: 'active',
      start_date: daysAgo(90),
      end_date: '2027-03-14',
      sort: 0,
    },
    planId,
  )
  const ms = (
    row: string,
    parent: Record<string, string>,
    title: string,
    status: string,
    due: number,
    sort: number,
    completed = 20,
  ) =>
    add(
      'milestones',
      {
        ...parent,
        title,
        status,
        due_date: daysAgo(-due),
        sort,
        completed_at: status === 'completed' ? `${daysAgo(completed)}T10:00:00Z` : null,
      },
      row,
    )
  const plan = { plan_id: planId }
  ms(milestones.three, plan, 'Run 3 km without stopping', 'completed', -40, 0, 42)
  ms(milestones.five, plan, 'Run 5 km', 'completed', -12, 1, 14)
  ms(milestones.eight, plan, 'Run 8 km', 'in_progress', 30, 2)
  ms(milestones.race, plan, 'Race day', 'not_started', 81, 3)
  ms(id(4, 5), { goal_id: goals.exam }, 'Finish the mathematics syllabus', 'completed', -8, 0, 9)
  ms(id(4, 6), { goal_id: goals.exam }, 'Sit 10 mock exams', 'in_progress', 60, 1)
  ms(id(4, 7), { goal_id: goals.exam }, 'Final revision', 'not_started', 100, 2)
  ms(id(4, 8), { goal_id: goals.garden }, 'Clear the bed', 'completed', -14, 0, 15)
  ms(id(4, 9), { goal_id: goals.garden }, 'Sow the first seeds', 'not_started', 1, 1)

  const finished = (ago: number) => ({
    status: 'done',
    completed_day: daysAgo(ago),
    completed_at: `${daysAgo(ago)}T09:00:00Z`,
  })
  const task = (row: string, fields: Record<string, unknown>) =>
    add(
      'tasks',
      { status: 'todo', ...fields },
      row,
      fields.status === 'done' && fields.completed_day === TODAY ? AT.early : AT.old,
    )
  const today = all ? finished(0) : {}
  task(tasks.library, {
    title: 'Renew my library card',
    category_id: areas[8],
    due_date: daysAgo(2),
    sort: 0,
    ...today,
  })
  task(tasks.shoes, {
    title: 'Buy running shoes',
    goal_id: goals.run,
    due_date: TODAY,
    due_time: '10:00',
    priority: 2,
    sort: 1,
    ...today,
  })
  task(tasks.algebra, {
    title: 'Past questions: algebra',
    goal_id: goals.exam,
    due_date: daysAgo(-1),
    sort: 2,
  })
  task(tasks.dentist, {
    title: 'Book a dentist',
    category_id: areas[0],
    due_date: daysAgo(-3),
    sort: 3,
  })
  task(tasks.signup, {
    title: 'Sign up for the race',
    goal_id: goals.run,
    due_date: daysAgo(-7),
    due_time: '18:00',
    priority: 3,
    remind: '1d',
    notes: 'Entries close on Friday. My sister is signing up too.',
    sort: 4,
  })
  ;[
    ['Check the date', true],
    ['Choose the 10 km', true],
    ['Pay the entry fee', false],
    ['Print my number', false],
  ].forEach(([title, ticked], sort) =>
    add('checklist_items', { task_id: tasks.signup, title, done: ticked, sort }, id(9, sort + 1)),
  )
  task(tasks.seedlings, {
    title: 'Plant the tomato seedlings',
    category_id: areas[10],
    due_date: daysAgo(-12),
    sort: 5,
  })
  task(tasks.club, { title: 'Find a running club', goal_id: goals.run, sort: 6 })
  task(tasks.six, {
    title: 'Run 6 km',
    milestone_id: milestones.eight,
    due_date: daysAgo(9),
    sort: 0,
    ...finished(9),
  })
  task(tasks.seven, {
    title: 'Run 7 km',
    milestone_id: milestones.eight,
    due_date: daysAgo(2),
    sort: 1,
    ...finished(2),
  })
  task(tasks.long, {
    title: 'Long run by the river',
    milestone_id: milestones.eight,
    due_date: daysAgo(-4),
    sort: 2,
  })

  HABITS.forEach(([name, area, time, share, streak, schedule = { type: 'daily' }], n) => {
    const habit = habitId(n + 1)
    const starts_on = daysAgo(330)
    const amount = name === 'Drink water'
    add(
      'habits',
      {
        name,
        kind: amount ? 'amount' : 'tick',
        unit: amount ? 'glasses' : null,
        step: amount ? 1 : null,
        category_id: areas[area],
        sort: n,
        goal_id: name === 'Run' ? goals.run : null,
      },
      habit,
    )
    add(
      'habit_schedules',
      { habit_id: habit, starts_on, target_amount: amount ? 8 : null, ...schedule },
      fixedId('habit_schedules', habit, starts_on),
    )
    add('habit_times', { habit_id: habit, time }, id(10, n + 1))
    const log = (ago: number, yes: boolean, glasses: number) => {
      const day = daysAgo(ago)
      add(
        'habit_logs',
        { habit_id: habit, day, done: yes, amount: amount ? glasses : null },
        fixedId('habit_logs', habit, day),
        ago === 0 ? AT.early : AT.old,
      )
    }
    const days = schedule.weekdays as number[] | undefined
    const run = streaks[name] ?? streak
    let row = 0
    let since = 0
    for (let ago = 1; ago <= 330; ago++) {
      if (days && !days.includes(new Date(daysAgo(ago)).getUTCDay())) continue
      row++
      if (row === run + 1) continue
      // Never a run that would have earned the 100 day badge.
      since = since >= 55 ? 0 : since + 1
      if (row > run && (since === 0 || roll() > share + 0.12 * Math.sin((ago + n * 40) / 25)))
        continue
      log(ago, true, 8)
    }
    if (amount) {
      if (water > 0 || all) log(0, all || water >= 8, all ? 8 : water)
    } else if (all || n < done) {
      if (!days || days.includes(new Date(TODAY).getUTCDay())) log(0, true, 0)
    }
  })

  if (!options.noCheckIns) {
    for (let ago = 230; ago > 0; ago--) {
      const mood = [4, 3, 4, 5, 4, 2, 4, 5, 3, 4][Math.floor(roll() * 10)]
      if (ago % 13 === 5) continue
      const day = daysAgo(ago)
      const said: Record<number, [string, string]> = {
        1: ['Ran before the rain came', 'Put my shoes by the door the night before'],
        2: ['Finished a whole past paper', 'Start reading earlier'],
        3: ['Called home and laughed a lot', 'Sleep before eleven'],
      }
      add(
        'check_ins',
        { day, mood, win: said[ago]?.[0], improve: said[ago]?.[1], evening_at: `${day}T19:00:00Z` },
        fixedId('check_ins', me.id, day),
        `${day}T19:00:00Z`,
      )
    }
  }
  for (let ago = 220; ago > 0; ago--) {
    if (roll() >= 0.4) continue
    add(
      'tasks',
      {
        title: CHORES[ago % CHORES.length],
        category_id: areas[[0, 1, 4, 5, 8, 8, 10, 2][Math.floor(roll() * 8)]!],
        ...finished(ago),
      },
      id(11, ago),
      `${daysAgo(ago)}T09:00:00Z`,
    )
  }

  add(
    'routines',
    {
      name: 'Morning',
      goal_id: goals.run,
      time: '06:00',
      starts_on: daysAgo(60),
      type: 'daily',
      sort: 0,
    },
    routineId,
  )
  const steps = ['Wake up', 'Drink water', 'Stretch', 'Plan the day']
  steps.forEach((title, sort) =>
    add(
      'routine_steps',
      sort < 2
        ? { routine_id: routineId, habit_id: habitId(sort + 1), sort }
        : { routine_id: routineId, title, sort },
      id(12, sort + 1),
    ),
  )
  if (all) {
    add(
      'routine_runs',
      {
        routine_id: routineId,
        day: TODAY,
        step_states: {
          [id(12, 1)]: 'done',
          [id(12, 2)]: 'done',
          [id(12, 3)]: 'done',
          [id(12, 4)]: 'done',
        },
        completed_at: AT.early,
      },
      fixedId('routine_runs', routineId, TODAY),
      AT.early,
    )
  }

  entry(add, 1, {
    ago: 0,
    title: 'Went anyway',
    mood: 4,
    goal: goals.run,
    text: 'Nearly skipped the run. Went anyway, slowly. Tomorrow I’ll put my shoes by the door.',
  })
  entry(add, 2, {
    ago: 1,
    title: 'Algebra, finally',
    mood: 5,
    goal: goals.exam,
    text: 'The third past question made sense today. Mum laughed when I told her.',
  })
  entry(add, 3, {
    ago: 2,
    title: 'What running is teaching me',
    mood: 4,
    kind: 'reflection',
    goal: goals.run,
    tags: ['running', 'patience'],
    text: 'The first ten minutes are the loudest. After that my head goes quiet and the road is enough.',
  })
  entry(add, 4, {
    ago: 3,
    title: 'A slow Sunday',
    mood: 3,
    text: 'Slept late. Read on the balcony until the light went.',
  })
  entry(add, 5, {
    ago: 8,
    title: 'A week of small things',
    mood: 5,
    kind: 'reflection',
    tags: ['grateful', 'family'],
    text: 'Grateful for a long call home, a cool morning and seedlings that came up.',
  })
  entry(add, 6, {
    ago: 12,
    title: 'Tired but here',
    mood: 2,
    text: 'Long day. Did one page instead of ten, and that still counts.',
  })
  entry(add, 7, {
    ago: 17,
    title: 'First tomatoes planted',
    mood: 4,
    goal: goals.garden,
    text: 'Soil under my nails all evening. Worth it.',
  })

  for (const [key, ago, name] of EARNED) {
    if (unearned.includes(key)) continue
    add(
      'badges_earned',
      { badge_key: key, earned_on: daysAgo(ago), detail: name ? { name } : null },
      fixedId('badges_earned', me.id, key),
      `${daysAgo(ago)}T09:00:00Z`,
    )
  }

  const history = (ago: number, action: string, item_type: string, item_id: string, name: string) =>
    add(
      'activity',
      {
        item_type,
        item_id,
        goal_id: goals.run,
        action,
        detail: { name },
        at: `${daysAgo(ago)}T10:00:00Z`,
      },
      undefined,
      `${daysAgo(ago)}T10:00:00Z`,
    )
  history(96, 'created', 'goals', goals.run, 'Run 10 km')
  history(90, 'created', 'plans', planId, 'Train for the race')
  history(42, 'completed', 'milestones', milestones.three, 'Run 3 km without stopping')
  history(14, 'completed', 'milestones', milestones.five, 'Run 5 km')
  history(2, 'done', 'tasks', tasks.seven, 'Run 7 km')

  // What was thrown away, and can still be brought back.
  const gone = (table: any, row: string, ago: number, fields: Record<string, unknown>) => {
    add(table, fields, row, `${daysAgo(40)}T08:00:00Z`)
    add(table, { deleted_at: `${daysAgo(ago)}T08:00:00Z` }, row, `${daysAgo(ago)}T08:00:00Z`)
  }
  gone('goals', id(13, 1), 3, {
    title: 'Learn the guitar',
    status: 'not_started',
    category_id: areas[8],
    sort: 9,
  })
  gone('tasks', id(13, 2), 12, { title: 'Paint the fence', status: 'todo', category_id: areas[10] })
  gone('journal_entries', id(13, 3), 1, {
    day: daysAgo(6),
    kind: 'daily',
    title: 'Notes from a long day',
    plain_text: 'Nothing much.',
    body: doc(p('Nothing much.')),
  })
  save()
}
