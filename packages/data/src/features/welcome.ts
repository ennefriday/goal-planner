/**
 * The welcome for new users: who sees it, how far they are, and the hint after it.
 *
 * What is chosen and typed stays on this device, in the `state` table, and goes with the account on signing out.
 * The account itself remembers the step with the areas in `onboardingStep`, such as "goal health,career", and in
 * `onboardingDoneAt` that it is over. Whoever was never in it has no step, and gets no hint either.
 */
import {
  type AreaColour,
  type Day,
  goalTitle,
  type Hint,
  nextHint,
  TIMES_OF_DAY,
  type TimeOfDay,
  WELCOME_STEPS,
  type WelcomeStep,
} from '@goalwren/domain'
import type { Table } from 'dexie'
import { defaultAreaId, newId } from '../ids'
import type { Store, Writer } from '../store'
import type { Row, TableName } from '../tables'
import { bySort, live } from '../tree'
import { goals } from './goals'
import { habits } from './habits'

/** What someone writes in a step, and the item it became. */
interface Written {
  words: string
  area: AreaColour | null
  id: string | null
}

export interface Welcome {
  id: 'welcome'
  step: WelcomeStep
  /** In the order of tapping. */
  areas: AreaColour[]
  goal: Written
  habit: Written & { when: TimeOfDay }
  /** Opened again from Settings. It then only adds, and leaves the account's own welcome alone. */
  again: boolean
  /** The day on which the last screen was reached. */
  endedOn: Day | null
}

/** What changes while typing. */
export interface WelcomeWords {
  areas?: AreaColour[]
  goal?: Omit<Written, 'id'>
  habit?: Omit<Written, 'id'> & { when: TimeOfDay }
}

/**
 * `unsure`: a new device can't tell yet whether there is anything in the account. `used`: there is, so this person
 * needs no welcome, and `settle` should write that down.
 */
export type WelcomeDue = 'yes' | 'no' | 'unsure' | 'used'

const NOTHING: Written = { words: '', area: null, id: null }
const NEW: Welcome = {
  id: 'welcome',
  step: 'areas',
  areas: [],
  goal: NOTHING,
  habit: { ...NOTHING, when: 'any' },
  again: false,
  endedOn: null,
}

/** The ten areas as the server makes them on the first sync, in its order. */
const AREAS: [AreaColour, name: string, icon: string][] = [
  ['health', 'Health and fitness', 'heart-pulse'],
  ['education', 'Education', 'graduation-cap'],
  ['career', 'Career', 'briefcase'],
  ['business', 'Business', 'store'],
  ['financial', 'Financial', 'wallet'],
  ['relationships', 'Relationships', 'users'],
  ['spiritual', 'Spiritual', 'flame'],
  ['mental', 'Mental', 'brain'],
  ['personal', 'Personal', 'user'],
  ['others', 'Others', 'shapes'],
]

/** Anything here means that someone knows Goalwren already, also when it is in the trash by now. */
const USED: TableName[] = [
  'goals',
  'plans',
  'milestones',
  'tasks',
  'habits',
  'routines',
  'check_ins',
  'journal_entries',
]

const asText = ({ step, areas }: Welcome) => `${step} ${areas.join(',')}`

/** Where another device is. That one may have made nothing yet. */
function fromText(text: string | null | undefined): Pick<Welcome, 'step' | 'areas'> {
  const [at, names = ''] = (text ?? '').split(' ')
  const step = WELCOME_STEPS.find((known) => known === at) ?? 'areas'
  const chosen = names.split(',')
  return { step, areas: AREAS.map(([area]) => area).filter((area) => chosen.includes(area)) }
}

export function welcome(store: Store) {
  const { db, userId } = store
  const rows = db.state as unknown as Table<Welcome, string>
  const get = () => rows.get('welcome')
  const profile = () => db.profiles.get(userId)

  const isUsed = async () => {
    for (const table of USED) if ((await db.table(table).count()) > 0) return true
    return false
  }

  const due = async (): Promise<WelcomeDue> => {
    const [now, account, state] = await Promise.all([get(), profile(), db.state.get('sync')])
    if (now && !now.again) {
      if (!account?.onboardingDoneAt) return 'yes'
      // The last screen comes back too, but not on another day.
      return now.step === 'end' && now.endedOn === (await store.today()) ? 'yes' : 'no'
    }
    if (account?.onboardingDoneAt) return 'no'
    if (await isUsed()) return state?.complete ? 'used' : 'no'
    return state?.complete ? 'yes' : 'unsure'
  }

  /** Changes how far it is, in the same save as what it made. */
  const change = (work: (now: Welcome, writer: Writer) => Promise<Partial<Welcome>>) =>
    store.write(async (writer): Promise<Welcome> => {
      const now = (await get()) ?? NEW
      const next = { ...now, ...(await work(now, writer)) }
      if (next.step === 'end') next.endedOn ??= writer.today
      await rows.put(next)
      if (next.again) return next
      const { onboardingDoneAt } = (await profile()) ?? {}
      if (onboardingDoneAt) return next
      await writer.save('profiles', userId, {
        onboardingStep: asText(next),
        ...(next.step === 'end' && { onboardingDoneAt: writer.at }),
      })
      return next
    })

  /** The user's area of this colour. Before the first sync it isn't here yet, so it is made as the server will. */
  const areaId = async (writer: Writer, colour: AreaColour | null): Promise<string | null> => {
    if (!colour) return null
    const own = live(await db.categories.toArray())
      .filter(({ color }) => color === colour)
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || bySort(a, b))[0]
    if (own) return own.id
    const usual = defaultAreaId(userId, colour)
    // They deleted the usual one. It stays deleted.
    const id = (await db.categories.get(usual)) ? newId() : usual
    const place = AREAS.findIndex(([area]) => area === colour)
    const [color, name, icon] = AREAS[place] ?? AREAS[0] ?? [colour, colour, 'shapes']
    await writer.save('categories', id, { name, icon, color, sort: place + 1 })
    return id
  }

  /** The item that an earlier visit to the step made, unless it was deleted since. */
  const made = async <T extends 'goals' | 'habits'>(table: T, { id }: Written) => {
    const row = id ? ((await db.table(table).get(id)) as Row<T> | undefined) : undefined
    return row && !row.deletedAt ? row.id : null
  }

  return {
    due,

    /** Someone who has things already has had their welcome. */
    settle: (): Promise<void> =>
      store.write(async (writer) => {
        if ((await due()) !== 'used') return
        const done = { onboardingDoneAt: writer.at }
        await writer.save('profiles', userId, done, { automatic: true })
      }),

    /** How far it is. Null for someone who should not see it. */
    open: (): Promise<Welcome | null> =>
      db.transaction('rw', db.tables, async () => {
        const now = await get()
        if (now) return now
        if ((await due()) !== 'yes') return null
        const begun = { ...NEW, ...fromText((await profile())?.onboardingStep) }
        await rows.put(begun)
        return begun
      }),

    /** For Settings: from the first step, with nothing filled in. */
    again: async (): Promise<void> => {
      await rows.put({ ...NEW, again: true })
    },

    /** Goes on without the first sync. Only for an account that was made just now, as it has nothing yet. */
    startAnyway: (): Promise<void> =>
      db.transaction('rw', db.state, async () => {
        await rows.put(NEW)
        await db.state.update('sync', { todayReady: true })
      }),

    /** Keeps what is chosen and typed, on this device only. */
    keep: (words: WelcomeWords): Promise<void> =>
      db.transaction('rw', db.state, async () => {
        const now = await get()
        if (!now) return
        await rows.put({
          ...now,
          areas: words.areas ?? now.areas,
          goal: { ...now.goal, ...words.goal },
          habit: { ...now.habit, ...words.habit },
        })
      }),

    /** Goes to another step and saves nothing but that. */
    go: (step: WelcomeStep): Promise<Welcome> => change(async () => ({ step })),

    /** Makes the goal, changes the one made before, or with no words takes that one back. */
    saveGoal: (words: string, area: AreaColour | null, step: WelcomeStep): Promise<Welcome> =>
      change(async (now, writer) => {
        const title = goalTitle(words)
        let id = await made('goals', now.goal)
        if (!title) {
          if (id) await goals(store).trash(id)
          return { step, goal: NOTHING }
        }
        const fields = { title, categoryId: await areaId(writer, area) }
        if (id) await goals(store).update(id, fields)
        else id = await goals(store).create(fields)
        return { step, goal: { words, area, id } }
      }),

    /** The same for the habit. It belongs to the goal, if there is one, and takes its area. */
    saveHabit: (
      { words, area, when }: Omit<Written, 'id'> & { when: TimeOfDay },
      steps: { withHabit: WelcomeStep; without: WelcomeStep },
    ): Promise<Welcome> =>
      change(async (now, writer) => {
        const name = words.replace(/\s+/g, ' ').trim()
        let id = await made('habits', now.habit)
        if (!name) {
          if (id) await habits(store).trash(id)
          return { step: steps.without, habit: NEW.habit }
        }
        const goal = await made('goals', now.goal)
        const time = TIMES_OF_DAY[when]
        const fields = {
          name,
          parent: goal ? { type: 'goals' as const, id: goal } : null,
          categoryId: goal ? null : await areaId(writer, area),
          times: time ? [{ time }] : [],
        }
        if (id) await habits(store).update(id, fields)
        else id = await habits(store).create({ ...fields, schedule: { type: 'daily' } })
        return { step: steps.withHabit, habit: { words, area, when, id } }
      }),

    /** It is over, from whichever step. What was made stays. */
    finish: (): Promise<void> =>
      store.write(async (writer) => {
        const now = (await get()) ?? NEW
        await rows.delete('welcome')
        if (now.again || (await profile())?.onboardingDoneAt) return
        await writer.save('profiles', userId, {
          onboardingStep: asText(now),
          onboardingDoneAt: writer.at,
        })
      }),

    /**
     * The next useful thing for someone who had the welcome less than two weeks ago. A check-in only counts while
     * its card is on the screen.
     */
    hint: async ({ canCheckIn = true } = {}): Promise<Hint | null> => {
      const { onboardingStep, onboardingDoneAt } = (await profile()) ?? {}
      if (!onboardingStep || !onboardingDoneAt) return null
      const has = async (table: TableName) => live(await db.table(table).toArray()).length > 0
      return nextHint(
        {
          goal: await has('goals'),
          habit: await has('habits'),
          check_in: !canCheckIn || (await has('check_ins')),
          journal: await has('journal_entries'),
        },
        { welcomed: await store.dayOf(onboardingDoneAt), today: await store.today() },
      )
    },

    /** No more hints, on any device. */
    setHints: (on: boolean): Promise<void> =>
      store.write(async (writer) => {
        await writer.save('profiles', userId, { onboardingStep: on ? 'end' : null })
      }),
  }
}
