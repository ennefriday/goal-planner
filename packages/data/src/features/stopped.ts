import { type Over, type Touched, whatStopped } from '@goalwren/domain'
import type { Database } from '../db'
import type { Store } from '../store'
import type { TableName } from '../tables'
import { workUnder } from '../tree'
import type { Change } from '../wire'
import { reminderFacts } from './reminders'

/** Something else about the item than its name or place changed, so it may not remind any more. */
const DECIDES = [
  'status',
  'deleted_at',
  'archived_at',
  'ended_on',
  'due_date',
  'target_date',
  'remind',
]

/** Which reminders are over because of what this device sent. A phone elsewhere may still have them. */
export async function stoppedBy(store: Store, changes: readonly Change[]): Promise<Over[]> {
  const touched = (await Promise.all(changes.map((change) => touchedBy(store, change)))).flat()
  if (touched.length === 0) return []
  const { device } = store
  const moment = { now: new Date(device.now()), timeZone: device.timeZone(), snoozes: [] }
  return whatStopped(await reminderFacts(store), moment, touched)
}

const milestonesUnder = async (db: Database, table: TableName, id: string): Promise<Touched[]> =>
  (await workUnder(db, table, id)).milestones.map(({ id }) => ({ type: 'milestone', id }))

async function touchedBy({ db }: Store, change: Change): Promise<Touched[]> {
  const { table, row_id: id, fields } = change
  // A new one can't have been planned elsewhere. Only that sends a name together with everything else.
  const isDecided =
    DECIDES.some((field) => field in fields) && !('title' in fields || 'name' in fields)
  const read: Partial<Record<TableName, () => Promise<Touched[]>>> = {
    habit_logs: async () => {
      const log = await db.habit_logs.get(id)
      return log ? [{ type: 'habit', id: log.habitId, day: log.day }] : []
    },
    habit_pauses: async () => {
      const pause = await db.habit_pauses.get(id)
      return pause ? [{ type: 'habit', id: pause.habitId }] : []
    },
    routine_runs: async () => {
      const run = await db.routine_runs.get(id)
      return run ? [{ type: 'routine', id: run.routineId, day: run.day }] : []
    },
    check_ins: async () => {
      const day = (await db.check_ins.get(id))?.day
      return day ? [{ type: 'evening', day }] : []
    },
    habits: async () => (isDecided ? [{ type: 'habit', id }] : []),
    routines: async () => (isDecided || fields.time === null ? [{ type: 'routine', id }] : []),
    tasks: async () => {
      if (!isDecided) return []
      const day = (await db.tasks.get(id))?.dueDate
      return [{ type: 'task', id }, ...(day ? [{ type: 'morning' as const, day }] : [])]
    },
    milestones: async () => (isDecided ? [{ type: 'milestone', id }] : []),
    goals: async () => {
      if (!isDecided) return []
      return [{ type: 'goal', id }, ...(await milestonesUnder(db, 'goals', id))]
    },
    plans: async () => (isDecided ? milestonesUnder(db, 'plans', id) : []),
  }
  return (await read[table]?.()) ?? []
}
