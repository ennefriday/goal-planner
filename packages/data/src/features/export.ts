/**
 * Everything a user has, as one JSON file, and the journal as Markdown beside it. Made from what is on the device.
 *
 * The format is described in docs/DATABASE.md ("Export"). Raise `EXPORT_VERSION` when a field is renamed, removed
 * or changes meaning. A new field needs no new version.
 */
import type { Store } from '../store'
import type { Row, TableName } from '../tables'
import { TABLES } from '../tables'
import { bySort } from '../tree'
import { hasWords } from './journal'
import { type JournalText, journalMarkdown } from './journal-markdown'

export const EXPORT_VERSION = 1

export interface ExportFiles {
  /** The JSON file. */
  data: string
  /** The journal as Markdown. */
  journal: string
}

type Loose = Record<string, unknown> & {
  id: string
  createdAt: string
  deletedAt: string | null
  sort?: number | null
}
type Rows = { [T in TableName]: Row<T>[] }

/** Only what means something to the user: no sync numbers, no empty fields. */
function tidy(row: object, ...without: string[]): Record<string, unknown> {
  const hidden = new Set(['rev', 'textChangeId', ...without])
  return Object.fromEntries(
    Object.entries(row).filter(([key, value]) => value !== null && !hidden.has(key)),
  )
}

const kept = <T extends { deletedAt: string | null }>(rows: T[]) =>
  rows.filter((row) => !row.deletedAt)

/** The rows that belong to each parent, ready to be looked up. Removed ones are left out. */
function under<T extends object>(rows: T[], column: keyof T, order?: (a: T, b: T) => number) {
  const groups = new Map<unknown, Record<string, unknown>[]>()
  const live = kept(rows as (T & { deletedAt: string | null })[])
  if (order) live.sort(order)
  for (const row of live) {
    const group = groups.get(row[column]) ?? []
    group.push(tidy(row, column as string))
    groups.set(row[column], group)
  }
  return (id: string) => groups.get(id) ?? []
}

const inOrder = <T extends Row<TableName>>(rows: T[]) =>
  (rows as unknown as Loose[]).sort((a, b) =>
    bySort({ ...a, sort: a.sort ?? null }, { ...b, sort: b.sort ?? null }),
  ) as unknown as T[]

const byDay = (a: { day: string; createdAt: string }, b: { day: string; createdAt: string }) =>
  a.day.localeCompare(b.day) || a.createdAt.localeCompare(b.createdAt)

/** 120 as "02:00". */
const clock = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, '0')).join(':')

async function read(store: Store): Promise<Rows> {
  const { db } = store
  // At one moment, so that nothing is cut in half by a sync.
  const rows = await db.transaction('r', db.tables, () =>
    Promise.all(TABLES.map((table) => db.table(table).toArray())),
  )
  return Object.fromEntries(TABLES.map((table, index) => [table, rows[index]])) as Rows
}

export const exporter = (store: Store) => ({
  /** `email` is the account's, which storage does not hold. */
  all: async ({ email, locale }: { email: string; locale?: string }): Promise<ExportFiles> => {
    const rows = await read(store)
    const profile = rows.profiles.find((row) => row.id === store.userId)

    const checklist = under(rows.checklist_items, 'taskId', (a, b) => bySort(a, b))
    const schedules = under(rows.habit_schedules, 'habitId', (a, b) =>
      a.startsOn.localeCompare(b.startsOn),
    )
    const times = under(rows.habit_times, 'habitId', (a, b) => a.time.localeCompare(b.time))
    const pauses = under(rows.habit_pauses, 'habitId', (a, b) =>
      a.startsOn.localeCompare(b.startsOn),
    )
    const logs = under(rows.habit_logs, 'habitId', byDay)
    const steps = under(rows.routine_steps, 'routineId', (a, b) => bySort(a, b))
    const runs = under(rows.routine_runs, 'routineId', byDay)

    const tagNames = new Map(kept(rows.tags).map((tag) => [tag.id, tag.name]))
    const tagsOf = new Map<string, string[]>()
    for (const link of kept(rows.journal_entry_tags)) {
      const name = tagNames.get(link.tagId)
      if (name) tagsOf.set(link.entryId, [...(tagsOf.get(link.entryId) ?? []), name])
    }
    const entries = rows.journal_entries
      .filter((entry) => hasWords(entry) || entry.mood || tagsOf.has(entry.id))
      .sort(byDay)
      .map((entry) => ({ ...entry, tags: (tagsOf.get(entry.id) ?? []).sort() }))

    const plain = <T extends Row<TableName>>(list: T[]) => inOrder(list).map((row) => tidy(row))

    const data = {
      format: 'goalwren-export',
      version: EXPORT_VERSION,
      exportedAt: new Date(store.device.now()).toISOString(),
      account: { email, ...(profile?.displayName && { name: profile.displayName }) },
      settings: {
        weekStartsOn: profile?.weekStart ?? 'monday',
        dayEndsAt: clock(profile?.dayEndsAt ?? 0),
        ...(profile?.timeZone && { timeZone: profile.timeZone }),
        reminders: kept(rows.notification_settings).map((row) =>
          tidy(row, 'id', 'createdAt', 'updatedAt'),
        ),
      },
      areas: inOrder(rows.categories).map(({ isDefault, color, sort: _, ...area }) => ({
        ...tidy(area),
        colour: color,
        builtIn: isDefault,
      })),
      goals: inOrder(rows.goals).map(({ color, ...goal }) => ({
        ...tidy(goal),
        ...(color && { colour: color }),
      })),
      goalUpdates: kept(rows.goal_updates)
        .sort(byDay)
        .map((row) => tidy(row)),
      goalProgress: kept(rows.goal_progress_days)
        .sort(byDay)
        .map((row) => tidy(row, 'id', 'createdAt', 'updatedAt')),
      plans: plain(rows.plans),
      milestones: plain(rows.milestones),
      tasks: inOrder(rows.tasks).map((task) => ({
        ...tidy(task),
        checklist: checklist(task.id),
      })),
      habits: inOrder(rows.habits).map((habit) => ({
        ...tidy(habit),
        schedules: schedules(habit.id),
        times: times(habit.id),
        pauses: pauses(habit.id),
        log: logs(habit.id),
      })),
      routines: inOrder(rows.routines).map((routine) => ({
        ...tidy(routine),
        steps: steps(routine.id),
        runs: runs(routine.id),
      })),
      checkIns: kept(rows.check_ins)
        .sort(byDay)
        .map((row) => tidy(row)),
      journal: entries.map(({ plainText, ...entry }) => ({
        ...tidy(entry, 'body'),
        text: plainText ?? '',
        // The same words with their headings, lists and bold.
        ...(entry.body && { formatted: entry.body }),
      })),
      history: kept(rows.activity)
        .sort((a, b) => a.at.localeCompare(b.at))
        .map((row) => tidy(row, 'id', 'createdAt', 'updatedAt')),
      badges: kept(rows.badges_earned)
        .sort((a, b) => a.earnedOn.localeCompare(b.earnedOn))
        .map((row) => tidy(row, 'id', 'createdAt', 'updatedAt')),
    }

    const written: JournalText[] = kept(entries).map((entry) => ({
      ...entry,
      otherVersion: Boolean(entry.conflictOf),
    }))
    return {
      data: `${JSON.stringify(data, null, 1)}\n`,
      journal: journalMarkdown(written, locale),
    }
  },
})
