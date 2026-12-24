import {
  chosenProblem,
  compareTasks,
  type Day,
  groupOf,
  remindFor,
  sortsAfterMove,
  TASK_GROUPS,
  type TaskGroup,
} from '@goalwren/domain'
import type { Database } from '../db'
import {
  check,
  checklistPatch,
  completedOn,
  type Input,
  InputError,
  order,
  taskInput,
  taskPatch,
} from '../input'
import { parentColumns, type Store, type Writer } from '../store'
import type { Row } from '../tables'
import { bySort, live, PARENTS, type Place, placer } from '../tree'
import { trashItem } from './trash'

type Task = Row<'tasks'>
const PARENT_COLUMNS = ['goalId', 'planId', 'milestoneId'] as const

export interface TaskSummary extends Place {
  task: Task
  checklist: { done: number; total: number }
}

export interface TaskDetails extends Place {
  task: Task
  checklist: Row<'checklist_items'>[]
}

/** The unfinished tasks by date. Every group is there, also when it is empty. */
export type TaskGroups = { group: TaskGroup; items: TaskSummary[] }[]

export async function checklistCounts(
  db: Database,
  taskIds: string[],
): Promise<Map<string, TaskSummary['checklist']>> {
  const counts = new Map(taskIds.map((id) => [id, { done: 0, total: 0 }]))
  for (const item of live(await db.checklist_items.where('taskId').anyOf(taskIds).toArray())) {
    const count = counts.get(item.taskId)
    if (!count) continue
    count.total++
    if (item.done) count.done++
  }
  return counts
}

function checkTime(task: { dueDate?: Day | null; dueTime?: string | null }) {
  if (task.dueTime && !task.dueDate) {
    throw new InputError('Choose a date first', { dueTime: 'Choose a date first' })
  }
}

export function tasks(store: Store) {
  const { db, device } = store

  const checklistOf = async (taskId: string) =>
    live(await db.checklist_items.where('taskId').equals(taskId).toArray()).sort(bySort)

  const summarise = async (rows: Task[]): Promise<TaskSummary[]> => {
    const place = await placer(db)
    const counts = await checklistCounts(
      db,
      rows.map(({ id }) => id),
    )
    return Promise.all(
      rows.map(async (task) => ({
        ...(await place(task)),
        task,
        checklist: counts.get(task.id) ?? { done: 0, total: 0 },
      })),
    )
  }

  /** Saves where one item now is among others. `ids` is their new order. */
  const move = (table: 'tasks' | 'checklist_items', id: string, ids: string[]): Promise<void> =>
    store.write(async (writer) => {
      await writer.need(table, id)
      const rows = (await db.table(table).bulkGet(check(order, ids))) as (
        | Row<typeof table>
        | undefined
      )[]
      const there = live(rows.filter((row) => row !== undefined))
      for (const { id: changed, sort } of sortsAfterMove(there, id)) {
        await writer.save(table, changed, { sort })
      }
    })

  const setStatus = async (
    writer: Writer,
    id: string,
    status: Task['status'],
    day: Day = writer.today,
  ) => {
    const task = await writer.need('tasks', id)
    if (task.status === status) return
    const done = status === 'done'
    await writer.save('tasks', id, {
      status,
      completedAt: done ? writer.at : null,
      completedDay: done ? day : null,
    })
    await writer.record('tasks', task, status)
    if (done) await writer.startGoalOf(task)
  }

  return {
    create: (input: Input<typeof taskInput>): Promise<string> =>
      store.write(async (writer) => {
        const { parent = null, checklist = [], ...fields } = check(taskInput, input)
        checkTime(fields)
        const problem = chosenProblem(fields, new Date(device.now()))
        if (problem) throw new InputError(problem, { reminderAt: problem })
        if (fields.categoryId) await writer.need('categories', fields.categoryId)
        const columns = await parentColumns(writer, PARENT_COLUMNS, parent)
        const id = await writer.create('tasks', { ...fields, ...columns })
        for (const [index, item] of checklist.entries()) {
          await writer.create('checklist_items', { taskId: id, sort: index + 1, ...item })
        }
        await writer.record('tasks', { id, ...fields, ...columns }, 'created')
        return id
      }),

    /**
     * A new date takes the task out of the order it was dragged into, and its reminder follows. Without a date it
     * has no time either.
     */
    update: (id: string, patch: Input<typeof taskPatch>): Promise<void> =>
      store.write(async (writer) => {
        const { parent, ...fields } = check(taskPatch, patch)
        const before = await writer.need('tasks', id)
        if (fields.dueDate !== undefined && fields.dueDate !== before.dueDate) {
          fields.sort ??= null
          if (fields.dueDate === null) fields.dueTime ??= null
        }
        if (fields.dueTime) checkTime({ ...before, ...fields })
        const now = new Date(device.now())
        Object.assign(fields, remindFor(before, fields, now, device.timeZone()))
        if (fields.categoryId) await writer.need('categories', fields.categoryId)
        const columns =
          parent === undefined ? {} : await parentColumns(writer, PARENT_COLUMNS, parent)
        await writer.save('tasks', id, { ...fields, ...columns })
      }),

    /** `day` is an earlier day it was done on. Without it, that is today. */
    complete: (id: string, day?: Day): Promise<void> =>
      store.write(async (writer) => {
        if (day) check(completedOn(writer.today), day)
        await setStatus(writer, id, 'done', day)
      }),
    reopen: (id: string): Promise<void> => store.write((writer) => setStatus(writer, id, 'todo')),
    cancel: (id: string): Promise<void> =>
      store.write((writer) => setStatus(writer, id, 'cancelled')),

    /** Its habits stay, unless `withItems` is set. */
    trash: (id: string, { withItems = false } = {}): Promise<void> =>
      store.write((writer) => trashItem(writer, 'tasks', id, withItems)),

    /** Moves a task among the ones around it. `ids` is their new order, first to last. */
    move: (id: string, ids: string[]): Promise<void> => move('tasks', id, ids),

    addChecklistItem: (taskId: string, input: Input<typeof checklistPatch>): Promise<string> =>
      store.write(async (writer) => {
        const { title, ...fields } = check(checklistPatch, input)
        if (!title) throw new InputError('Give it a name', { title: 'Give it a name' })
        await writer.need('tasks', taskId)
        return writer.create('checklist_items', { taskId, title, ...fields })
      }),

    updateChecklistItem: (id: string, patch: Input<typeof checklistPatch>): Promise<void> =>
      store.write(async (writer) => {
        const fields = check(checklistPatch, patch)
        await writer.need('checklist_items', id)
        await writer.save('checklist_items', id, fields)
      }),

    removeChecklistItem: (id: string): Promise<void> =>
      store.write(async (writer) => {
        await writer.need('checklist_items', id)
        await writer.trash('checklist_items', id)
      }),

    restoreChecklistItem: (id: string): Promise<void> =>
      store.write(async (writer) => {
        const item = await db.checklist_items.get(id)
        if (item) await writer.save('checklist_items', id, { deletedAt: null })
      }),

    moveChecklistItem: (id: string, ids: string[]): Promise<void> =>
      move('checklist_items', id, ids),

    /** Every task, or those directly under one parent, or with null the standalone ones. */
    list: async (
      parent?: { type: 'goals' | 'plans' | 'milestones'; id: string } | null,
    ): Promise<TaskSummary[]> => {
      const rows = parent
        ? await db.tasks.where(PARENTS[parent.type]).equals(parent.id).toArray()
        : (await db.tasks.toArray()).filter(
            (task) => parent === undefined || PARENT_COLUMNS.every((column) => !task[column]),
          )
      return summarise(live(rows).sort(bySort))
    },

    /**
     * What is left to do, by date. `keep` names tasks that stay where they are although they are done, for a
     * list that must not jump right after a tick.
     */
    groups: async (keep: Iterable<string> = []): Promise<TaskGroups> => {
      const [today, profile] = await Promise.all([store.today(), db.profiles.get(store.userId)])
      const kept = new Set(keep)
      const rows = live(await db.tasks.toArray())
        .filter((task) => task.status === 'todo' || kept.has(task.id))
        .sort(compareTasks)
      const items = await summarise(rows)
      const weekStart = profile?.weekStart ?? 'monday'
      return TASK_GROUPS.map((group) => ({
        group,
        items: items.filter(({ task }) => groupOf(task.dueDate, today, weekStart) === group),
      }))
    },

    /** Done and cancelled tasks, the latest first, and how many there are. */
    finished: async (
      limit: number,
      except: Iterable<string> = [],
    ): Promise<{ total: number; items: TaskSummary[] }> => {
      const left = new Set(except)
      const when = (task: Task) => task.completedAt ?? task.updatedAt
      const rows = live(await db.tasks.toArray())
        .filter((task) => task.status !== 'todo' && !left.has(task.id))
        .sort((a, b) => when(b).localeCompare(when(a)))
      return { total: rows.length, items: await summarise(rows.slice(0, limit)) }
    },

    get: async (id: string): Promise<TaskDetails | null> => {
      const task = await db.tasks.get(id)
      if (!task || task.deletedAt) return null
      const place = await placer(db)
      return { ...(await place(task)), task, checklist: await checklistOf(id) }
    },
  }
}
