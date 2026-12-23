import { check, checklistPatch, type Input, InputError, taskInput, taskPatch } from '../input'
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

export function tasks(store: Store) {
  const { db } = store

  const checklistOf = async (taskId: string) =>
    live(await db.checklist_items.where('taskId').equals(taskId).toArray()).sort(bySort)

  const setStatus = async (writer: Writer, id: string, status: Task['status']) => {
    const task = await writer.need('tasks', id)
    if (task.status === status) return
    const done = status === 'done'
    await writer.save('tasks', id, {
      status,
      completedAt: done ? writer.at : null,
      completedDay: done ? writer.today : null,
    })
    await writer.record('tasks', task, status)
    if (done) await writer.startGoalOf(task)
  }

  return {
    create: (input: Input<typeof taskInput>): Promise<string> =>
      store.write(async (writer) => {
        const { parent = null, ...fields } = check(taskInput, input)
        if (fields.categoryId) await writer.need('categories', fields.categoryId)
        const columns = await parentColumns(writer, PARENT_COLUMNS, parent)
        const id = await writer.create('tasks', { ...fields, ...columns })
        await writer.record('tasks', { id, ...fields, ...columns }, 'created')
        return id
      }),

    update: (id: string, patch: Input<typeof taskPatch>): Promise<void> =>
      store.write(async (writer) => {
        const { parent, ...fields } = check(taskPatch, patch)
        await writer.need('tasks', id)
        if (fields.categoryId) await writer.need('categories', fields.categoryId)
        const columns =
          parent === undefined ? {} : await parentColumns(writer, PARENT_COLUMNS, parent)
        await writer.save('tasks', id, { ...fields, ...columns })
      }),

    complete: (id: string): Promise<void> => store.write((writer) => setStatus(writer, id, 'done')),
    reopen: (id: string): Promise<void> => store.write((writer) => setStatus(writer, id, 'todo')),
    cancel: (id: string): Promise<void> =>
      store.write((writer) => setStatus(writer, id, 'cancelled')),

    /** Its habits stay, unless `withItems` is set. */
    trash: (id: string, { withItems = false } = {}): Promise<void> =>
      store.write((writer) => trashItem(writer, 'tasks', id, withItems)),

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

    /** Every task, or those directly under one parent, or with null the standalone ones. */
    list: async (
      parent?: { type: 'goals' | 'plans' | 'milestones'; id: string } | null,
    ): Promise<TaskSummary[]> => {
      const rows = parent
        ? await db.tasks.where(PARENTS[parent.type]).equals(parent.id).toArray()
        : (await db.tasks.toArray()).filter(
            (task) => parent === undefined || PARENT_COLUMNS.every((column) => !task[column]),
          )
      const sorted = live(rows).sort(bySort)
      const place = await placer(db)
      const counts = new Map(sorted.map((task) => [task.id, { done: 0, total: 0 }]))
      const items = db.checklist_items.where('taskId').anyOf([...counts.keys()])
      for (const item of live(await items.toArray())) {
        const count = counts.get(item.taskId)
        if (!count) continue
        count.total++
        if (item.done) count.done++
      }
      return Promise.all(
        sorted.map(async (task) => ({
          ...(await place(task)),
          task,
          checklist: counts.get(task.id) ?? { done: 0, total: 0 },
        })),
      )
    },

    get: async (id: string): Promise<TaskDetails | null> => {
      const task = await db.tasks.get(id)
      if (!task || task.deletedAt) return null
      const place = await placer(db)
      return { ...(await place(task)), task, checklist: await checklistOf(id) }
    },
  }
}
