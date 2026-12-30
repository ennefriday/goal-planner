import type { SyncProblem } from '@goalwren/data'

const KIND: Partial<Record<SyncProblem['table'], string>> = {
  goals: 'goal',
  goal_updates: 'goal update',
  plans: 'plan',
  milestones: 'milestone',
  tasks: 'task',
  checklist_items: 'checklist item',
  habits: 'habit',
  habit_schedules: 'habit schedule',
  habit_times: 'habit reminder',
  habit_pauses: 'habit pause',
  habit_logs: 'habit tick',
  routines: 'routine',
  routine_steps: 'routine step',
  routine_runs: 'routine',
  check_ins: 'check-in',
  journal_entries: 'journal entry',
  tags: 'tag',
  journal_entry_tags: 'journal tag',
  categories: 'life area',
  profiles: 'setting',
  notification_settings: 'reminder setting',
}

const PRIVATE = new Set<SyncProblem['table']>(['journal_entries', 'journal_entry_tags', 'tags'])

/** For a locked journal: its titles and tags are not named. */
export const withoutPrivateName = (problem: SyncProblem): SyncProblem =>
  PRIVATE.has(problem.table) ? { ...problem, name: null } : problem

export const hasPrivateName = ({ table, name }: SyncProblem) => PRIVATE.has(table) && Boolean(name)

/** The codes are in supabase/README.md. Most only mean that the app and the server disagree about something. */
const REASON: Record<string, string> = {
  duplicate: 'Another device already added the same thing.',
  missing_link: 'It belongs to something that no longer exists.',
  unknown_table: 'The server doesn’t know this kind of item yet.',
  unknown_field: 'The server doesn’t know this setting yet.',
}

/** What the user reads about a refused change. */
export function wordsOf({ table, name, code, isNew }: SyncProblem) {
  const kind = KIND[table] ?? 'item'
  const item = name ? `${name} (${kind})` : kind[0]?.toUpperCase() + kind.slice(1)
  return {
    item,
    reason: REASON[code] ?? 'The server didn’t accept it.',
    discarding: isNew
      ? `${item} was never saved to your account. It is deleted from this device, with everything that belongs to it.`
      : `${item} goes back to how it is saved in your account.`,
  }
}
