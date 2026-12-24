import type { ActivityLine } from '@goalwren/data'

/** What was done, by the names the storage layer keeps. */
const ACTIONS: Record<string, string> = {
  created: 'added',
  trashed: 'deleted',
  restored: 'restored',
  archived: 'archived',
  unarchived: 'brought back',
  not_started: 'set back to not started',
  in_progress: 'in progress',
  on_hold: 'put on hold',
  completed: 'completed',
  cancelled: 'cancelled',
  draft: 'set back to draft',
  active: 'started',
  todo: 'not done after all',
  done: 'done',
  paused: 'paused',
  resumed: 'resumed',
  ended: 'ended',
  reopened: 'started again',
  schedule_changed: 'changed',
}

const ITEMS: Partial<Record<ActivityLine['itemType'], string>> = {
  goals: 'Goal',
  plans: 'Plan',
  milestones: 'Milestone',
  tasks: 'Task',
  habits: 'Habit',
  routines: 'Routine',
}

/** "Goal added", "Task done: Buy shoes" */
export function historyWords({ itemType, action, detail }: ActivityLine): string {
  // An action from a newer version of the app is still something that changed.
  const what = `${ITEMS[itemType] ?? 'Item'} ${ACTIONS[action] ?? 'changed'}`
  const name = detail?.name
  return itemType === 'goals' || typeof name !== 'string' ? what : `${what}: ${name}`
}
