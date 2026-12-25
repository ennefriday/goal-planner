/**
 * What users may enter. The limits are the server's, so nothing gets saved here that it would refuse later.
 * The messages are shown to the user as they are.
 */
import { type Schedule, TASK_REMINDS, type Weekday } from '@goalwren/domain'
import * as z from 'zod/mini'
import { cleanText } from './wire'

/** Something the user can put right. `fields` has one message per wrong field. */
export class InputError extends Error {
  override name = 'InputError'
  constructor(
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message)
  }
}

export function check<T extends z.ZodMiniType>(schema: T, value: z.input<T>): z.output<T> {
  const result = z.safeParse(schema, cleanText(value))
  if (result.success) return result.data
  const fields: Record<string, string> = {}
  for (const { path, message } of result.error.issues) fields[path.join('.')] ??= message
  throw new InputError(Object.values(fields)[0] ?? 'Check this', fields)
}

const text = (max: number) =>
  z.string('Enter some text').check(z.trim(), z.maxLength(max, `Keep it under ${max} characters`))
const name = (max: number) => text(max).check(z.minLength(1, 'Give it a name'))
/** Empty text is kept as "nothing". */
const note = (max: number) =>
  z.pipe(
    z.nullable(
      z.string('Enter some text').check(z.maxLength(max, `Keep it under ${max} characters`)),
    ),
    z.transform((value) => (value?.trim() ? value : null)),
  )
const id = z.uuid('Choose one from the list')
const whole = (min: number, max: number) => {
  const message = `Choose a whole number from ${min} to ${max}`
  return z.int(message).check(z.minimum(min, message), z.maximum(max, message))
}
const NUMBER = 'Enter a number'
// Smaller fractions need more decimals than the server keeps.
const amount = z
  .number(NUMBER)
  .check(
    z.refine(
      (value) => Math.abs(value) < 1e15 && (value === 0 || Math.abs(value) >= 0.001),
      NUMBER,
    ),
  )
const target = amount.check(z.positive('Enter a number above 0'))
const percent = z.nullable(
  amount.check(z.minimum(0, 'Choose 0 to 100'), z.maximum(100, 'Choose 0 to 100')),
)

function isDay(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`)
  return (
    /^(19|20|21)\d\d-\d\d-\d\d$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(value)
  )
}
export const day = z.string('Choose a date').check(z.refine(isDay, 'Choose a date'))
const time = z.string('Choose a time').check(z.regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a time'))
const moment = z.pipe(
  z.string('Choose a time').check(z.refine((v) => !Number.isNaN(Date.parse(v)), 'Choose a time')),
  z.transform((value) => new Date(value).toISOString()),
)
const icon = z.string('Choose an icon').check(z.regex(/^[a-z0-9-]{1,40}$/, 'Choose an icon'))
const sort = z.nullable(z.number())
const followUps = z.nullable(whole(0, 10))
const mood = z.nullable(whole(1, 5))

const parentOf = <T extends 'goals' | 'plans' | 'milestones' | 'tasks'>(types: T[]) =>
  z.nullable(z.object({ type: z.enum(types), id }, 'Choose one from the list'))

export const schedule = z.pipe(
  z.discriminatedUnion(
    'type',
    [
      z.object({ type: z.literal('daily') }),
      z.object({
        type: z.literal('weekdays'),
        weekdays: z.array(whole(0, 6), 'Choose at least one day').check(
          z.minLength(1, 'Choose at least one day'),
          z.refine((days) => new Set(days).size === days.length, 'Choose each day once'),
        ),
      }),
      z.object({ type: z.literal('weekly'), timesPerPeriod: whole(1, 7) }),
      z.object({ type: z.literal('monthly'), timesPerPeriod: whole(1, 31) }),
      z.object({ type: z.literal('every_n_days'), everyNDays: whole(1, 366) }),
    ],
    'Choose how often',
  ),
  z.transform(
    (value): Schedule =>
      value.type === 'weekdays'
        ? { type: value.type, weekdays: value.weekdays.toSorted() as Weekday[] }
        : value,
  ),
)

const some = <T extends z.core.$ZodShape>(shape: T) => z.partial(z.object(shape))

const color = z.enum(
  [
    'health',
    'education',
    'career',
    'business',
    'financial',
    'relationships',
    'spiritual',
    'mental',
    'personal',
    'others',
  ],
  'Choose a colour',
)
export const AREA_NAME_MAX = 40
export const categoryPatch = some({ name: name(AREA_NAME_MAX), icon, color, sort })
export const categoryInput = z.extend(categoryPatch, { name: name(AREA_NAME_MAX), icon, color })

export const goalPatch = some({
  title: name(300),
  why: note(5000),
  notes: note(50_000),
  categoryId: z.nullable(id),
  color: z.nullable(color),
  progressMode: z.enum(['steps', 'number', 'manual'], 'Choose how to measure it'),
  numberStart: z.nullable(amount),
  numberTarget: z.nullable(amount),
  numberUnit: note(40),
  manualProgress: percent,
  startDate: z.nullable(day),
  targetDate: z.nullable(day),
  sort,
})
export const goalInput = z.extend(goalPatch, { title: name(300) })
export const goalUpdateInput = z.object({
  value: amount,
  day: z.optional(day),
  note: z.optional(note(2000)),
})

export const planPatch = some({
  title: name(300),
  parent: parentOf(['goals']),
  notes: note(50_000),
  startDate: z.nullable(day),
  endDate: z.nullable(day),
  sort,
})
export const planInput = z.extend(planPatch, { title: name(300) })

export const milestonePatch = some({
  title: name(300),
  parent: parentOf(['goals', 'plans']),
  dueDate: z.nullable(day),
  manualProgress: percent,
  sort,
})
export const milestoneInput = z.extend(milestonePatch, { title: name(300) })
export const itemOrder = z.array(id)

export const taskPatch = some({
  title: name(300),
  parent: parentOf(['goals', 'plans', 'milestones']),
  categoryId: z.nullable(id),
  notes: note(50_000),
  priority: z.nullable(whole(0, 3)),
  dueDate: z.nullable(day),
  dueTime: z.nullable(time),
  durationMin: z.nullable(whole(1, 10_080)),
  remind: z.nullable(z.enum(TASK_REMINDS, 'Choose when to remind')),
  reminderAt: z.nullable(moment),
  sort,
})
export const taskInput = z.extend(taskPatch, {
  title: name(300),
  checklist: z.optional(z.array(z.object({ title: name(500), done: z.optional(z.boolean()) }))),
})
export const checklistPatch = some({ title: name(500), done: z.boolean(), sort })
/** The ids of a list in the order the user wants. */
export const order = z.array(id)
export const completedOn = (today: string) =>
  day.check(z.refine((value) => value <= today, 'That day is still to come'))

export const habitTimes = z
  .array(z.object({ time, followUps: z.optional(followUps) }))
  .check(
    z.refine((all) => new Set(all.map((t) => t.time)).size === all.length, 'Choose each time once'),
  )
export const habitPatch = some({
  name: name(200),
  parent: parentOf(['goals', 'plans', 'milestones', 'tasks']),
  categoryId: z.nullable(id),
  icon: z.nullable(icon),
  unit: note(40),
  step: z.nullable(target),
  sort,
})
/** What an existing habit can change. A tick habit stays one, so its `kind` is not here. */
export const habitChange = z.extend(habitPatch, {
  schedule: z.optional(schedule),
  targetAmount: z.optional(target),
  times: z.optional(habitTimes),
})
export const habitInput = z
  .extend(habitPatch, {
    name: name(200),
    kind: z.optional(z.enum(['tick', 'amount'])),
    schedule,
    targetAmount: z.optional(target),
    times: z.optional(habitTimes),
  })
  .check(
    z.refine((habit) => habit.kind !== 'amount' || habit.targetAmount !== undefined, {
      path: ['targetAmount'],
      error: 'Enter a number above 0',
    }),
  )
export const scheduleChange = z.object({
  schedule: z.optional(schedule),
  targetAmount: z.optional(target),
})
export const habitOrder = z.array(id)
export const goalOrder = z.array(id)
export const loggedAmount = amount.check(z.minimum(0, 'Enter 0 or more'))

export const routinePatch = some({
  name: name(200),
  goalId: z.nullable(id),
  icon: z.nullable(icon),
  schedule,
  time: z.nullable(time),
  sort,
})
export const routineInput = z.extend(routinePatch, { name: name(200) })
export const routineSteps = z
  .array(
    z.union(
      [
        z.object({ id: z.optional(id), habitId: id }),
        z.object({ id: z.optional(id), title: name(200) }),
      ],
      'Choose a habit or give the step a name',
    ),
  )
  // The server has room for the answers to a few hundred steps a day.
  .check(z.minLength(1, 'Add at least one step'), z.maxLength(100, 'Keep it to 100 steps'))
export const routineOrder = z.array(id)

export const morningInput = z.object({
  topTaskIds: z.array(id).check(z.maxLength(3, 'Choose up to three')),
})
/** Only what changed. The first time that must be the mood. */
export const eveningInput = z.object({
  mood: z.optional(whole(1, 5)),
  win: z.optional(note(2000)),
  improve: z.optional(note(2000)),
})

export const journalText = z.object({
  title: note(300),
  body: z
    .record(z.string(), z.unknown())
    .check(z.refine((body) => storedSize(body) <= 500_000, 'This entry is too long')),
  plainText: z.string().check(z.maxLength(100_000, 'This entry is too long')),
})
export const journalPatch = some({
  day,
  kind: z.enum(['daily', 'reflection']),
  mood,
  goalId: z.nullable(id),
})
export const journalInput = z.extend(journalPatch, journalText.shape)
export const tagName = name(60)

export const profileInput = some({
  displayName: note(80),
  theme: z.enum(['system', 'light', 'dark']),
  weekStart: z.enum(['monday', 'sunday']),
  dayEndsAt: whole(0, 300),
  timeZone: z.nullable(z.string().check(z.regex(/^[A-Za-z0-9_+/-]{1,64}$/, 'Choose a time zone'))),
  onboardingStep: note(60),
  onboardingDoneAt: z.nullable(moment),
  newsSeenAt: z.nullable(moment),
})
export const notificationType = z
  .string()
  .check(z.regex(/^[a-z][a-z0-9_]{0,59}$/, 'Unknown notification type'))
export const notificationInput = some({
  enabled: z.boolean(),
  time: z.nullable(time),
  followUps,
  channels: z.nullable(z.array(z.string().check(z.maxLength(30))).check(z.maxLength(10))),
  quietFrom: z.nullable(time),
  quietTo: z.nullable(time),
})

/** The most bytes Postgres can need for this. It writes a space after every comma and colon. */
function storedSize(value: unknown): number {
  const json = JSON.stringify(value)
  return new TextEncoder().encode(json).length + (json.match(/[,:]/g)?.length ?? 0)
}

export type Input<T extends z.ZodMiniType> = z.input<T>
