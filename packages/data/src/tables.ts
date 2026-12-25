/**
 * Every synced table. Names are the server's, so a row can be followed from the screen to the database.
 * Column names are camelCase here and snake_case on the wire (see wire.ts).
 */
import type { AreaColour, Day, Schedule, TaskRemind, Weekday, WeekStart } from '@goalwren/domain'

/** On every row. `updatedAt` is the time of its latest edit. `rev` is 0 until the server has numbered it. */
interface Base {
  id: string
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  rev: number
}

const no = <T>() => null as T | null

const schedule = {
  type: 'daily' as Schedule['type'],
  weekdays: no<Weekday[]>(),
  timesPerPeriod: no<number>(),
  everyNDays: no<number>(),
  anchorOn: no<Day>(),
  weekStart: 'monday' as WeekStart,
}
const scheduleColumns = Object.keys(schedule)

type ItemType =
  | 'goals'
  | 'plans'
  | 'milestones'
  | 'tasks'
  | 'habits'
  | 'routines'
  | 'check_ins'
  | 'journal_entries'
  | 'badges_earned'

/** A new row before anything is filled in. The defaults are the server's. */
const blanks = {
  profiles: {
    displayName: no<string>(),
    theme: 'system' as 'system' | 'light' | 'dark',
    weekStart: 'monday' as WeekStart,
    dayEndsAt: 0,
    timeZone: no<string>(),
    onboardingStep: no<string>(),
    onboardingDoneAt: no<string>(),
    newsSeenAt: no<string>(),
  },
  notification_settings: {
    type: '',
    enabled: true,
    time: no<string>(),
    followUps: no<number>(),
    channels: no<string[]>(),
    quietFrom: no<string>(),
    quietTo: no<string>(),
  },
  devices: {
    platform: 'web' as 'android' | 'windows' | 'web',
    pushToken: no<string>(),
    appVersion: no<string>(),
    lastSeenAt: no<string>(),
  },
  categories: { name: '', icon: '', color: '', sort: no<number>(), isDefault: false },
  goals: {
    title: '',
    why: no<string>(),
    notes: no<string>(),
    categoryId: no<string>(),
    /** One of the ten colours. Null, or missing on a row an older version saved, means its life area's. */
    color: no<AreaColour>(),
    status: 'not_started' as 'not_started' | 'in_progress' | 'on_hold' | 'completed' | 'cancelled',
    progressMode: 'steps' as 'steps' | 'number' | 'manual',
    numberStart: no<number>(),
    numberTarget: no<number>(),
    numberUnit: no<string>(),
    manualProgress: no<number>(),
    startDate: no<Day>(),
    targetDate: no<Day>(),
    completedAt: no<string>(),
    archivedAt: no<string>(),
    sort: no<number>(),
  },
  goal_updates: { goalId: '', value: 0, day: '' as Day, note: no<string>() },
  goal_progress_days: { goalId: '', day: '' as Day, percent: 0 },
  plans: {
    goalId: no<string>(),
    title: '',
    notes: no<string>(),
    status: 'draft' as 'draft' | 'active' | 'on_hold' | 'completed' | 'cancelled',
    startDate: no<Day>(),
    endDate: no<Day>(),
    sort: no<number>(),
  },
  milestones: {
    goalId: no<string>(),
    planId: no<string>(),
    title: '',
    status: 'not_started' as 'not_started' | 'in_progress' | 'completed' | 'cancelled',
    dueDate: no<Day>(),
    manualProgress: no<number>(),
    completedAt: no<string>(),
    sort: no<number>(),
  },
  tasks: {
    goalId: no<string>(),
    planId: no<string>(),
    milestoneId: no<string>(),
    categoryId: no<string>(),
    title: '',
    notes: no<string>(),
    status: 'todo' as 'todo' | 'done' | 'cancelled',
    priority: no<number>(),
    dueDate: no<Day>(),
    dueTime: no<string>(),
    durationMin: no<number>(),
    remind: no<TaskRemind>(),
    reminderAt: no<string>(),
    completedAt: no<string>(),
    completedDay: no<Day>(),
    sort: no<number>(),
  },
  checklist_items: { taskId: '', title: '', done: false, sort: no<number>() },
  habits: {
    goalId: no<string>(),
    planId: no<string>(),
    milestoneId: no<string>(),
    taskId: no<string>(),
    categoryId: no<string>(),
    name: '',
    icon: no<string>(),
    kind: 'tick' as 'tick' | 'amount',
    unit: no<string>(),
    /** What one tap adds to an amount habit. Null means 1. */
    step: no<number>(),
    status: 'active' as 'active' | 'paused' | 'ended',
    endedOn: no<Day>(),
    archivedAt: no<string>(),
    sort: no<number>(),
  },
  habit_schedules: { habitId: '', startsOn: '' as Day, ...schedule, targetAmount: no<number>() },
  habit_times: { habitId: '', time: '', followUps: no<number>() },
  habit_pauses: { habitId: '', startsOn: '' as Day, endsOn: no<Day>() },
  habit_logs: {
    habitId: '',
    day: '' as Day,
    amount: no<number>(),
    done: false,
    loggedAt: no<string>(),
    timeZone: no<string>(),
  },
  routines: {
    goalId: no<string>(),
    name: '',
    icon: no<string>(),
    startsOn: no<Day>(),
    ...schedule,
    time: no<string>(),
    sort: no<number>(),
  },
  routine_steps: {
    routineId: '',
    habitId: no<string>(),
    title: no<string>(),
    sort: no<number>(),
  },
  routine_runs: {
    routineId: '',
    day: '' as Day,
    stepStates: no<Record<string, 'done' | 'skipped'>>(),
    completedAt: no<string>(),
  },
  check_ins: {
    day: '' as Day,
    mood: no<number>(),
    win: no<string>(),
    improve: no<string>(),
    topTaskIds: no<string[]>(),
    morningAt: no<string>(),
    eveningAt: no<string>(),
  },
  journal_entries: {
    goalId: no<string>(),
    day: '' as Day,
    kind: 'daily' as 'daily' | 'reflection',
    title: no<string>(),
    body: no<object>(),
    plainText: no<string>(),
    mood: no<number>(),
    conflictOf: no<string>(),
    textChangeId: no<string>(),
  },
  tags: { name: '' },
  journal_entry_tags: { entryId: '', tagId: '' },
  activity: {
    itemType: 'goals' as ItemType,
    itemId: '',
    goalId: no<string>(),
    action: '',
    detail: no<Record<string, unknown>>(),
    at: '',
  },
  badges_earned: {
    badgeKey: '',
    earnedOn: '' as Day,
    detail: no<Record<string, unknown>>(),
  },
  notifications: {
    type: '',
    title: '',
    itemType: no<ItemType>(),
    itemId: no<string>(),
    readAt: no<string>(),
  },
}

export type TableName = keyof typeof blanks
export type Columns<T extends TableName> = (typeof blanks)[T]
export type Row<T extends TableName> = Base & Columns<T>

export const TABLES = Object.keys(blanks) as TableName[]
export const isTable = (name: string): name is TableName => Object.hasOwn(blanks, name)
export const blank = <T extends TableName>(table: T): Columns<T> => blanks[table]

/** What the user called a row, for the tables that have names. */
export const nameOf = (row: { name?: string; title?: string | null }): string | null =>
  row.name || row.title || null

/**
 * Columns that only make sense as one value. When one changes, all are sent, so an edit made elsewhere can't
 * leave half of each: two parents, a schedule without its details, an amount that disagrees with `done`.
 */
export const TOGETHER: Partial<Record<TableName, string[][]>> = {
  goals: [['status', 'completedAt']],
  milestones: [
    ['goalId', 'planId'],
    ['status', 'completedAt'],
  ],
  tasks: [
    ['goalId', 'planId', 'milestoneId'],
    ['status', 'completedAt', 'completedDay'],
  ],
  habits: [
    ['goalId', 'planId', 'milestoneId', 'taskId'],
    ['status', 'endedOn'],
  ],
  habit_schedules: [[...scheduleColumns, 'targetAmount']],
  habit_logs: [['amount', 'done', 'loggedAt', 'timeZone']],
  routines: [['startsOn', ...scheduleColumns]],
  journal_entries: [['title', 'body', 'plainText']],
}

/** Tables whose ids are built from these columns (see ids.ts), so they never change after creation. */
export const ID_COLUMNS: Partial<Record<TableName, string[]>> = {
  profiles: [],
  notification_settings: ['type'],
  goal_progress_days: ['goalId', 'day'],
  habit_schedules: ['habitId', 'startsOn'],
  habit_logs: ['habitId', 'day'],
  routine_runs: ['routineId', 'day'],
  check_ins: ['day'],
  journal_entry_tags: ['entryId', 'tagId'],
  badges_earned: ['badgeKey'],
}
