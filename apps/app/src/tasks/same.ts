import type { TaskGroups, TaskSummary } from '@goalwren/data'

type Shown = Pick<TaskSummary, 'task' | 'goal' | 'area' | 'checklist'>

/** By content. The time of the last edit is not enough: it stays the same while a device's clock is behind. */
const sameRow = <T extends object>(a: T | null, b: T | null) =>
  a === b ||
  (a !== null && b !== null && (Object.keys(a) as (keyof T)[]).every((key) => a[key] === b[key]))

/** Do both look the same on screen? Every read brings new objects, also for tasks that did not change. */
export const sameItem = (a: Shown, b: Shown) =>
  sameRow(a.task, b.task) &&
  sameRow(a.goal, b.goal) &&
  sameRow(a.area, b.area) &&
  a.checklist.done === b.checklist.done &&
  a.checklist.total === b.checklist.total

/** The new groups, made of the old objects wherever nothing changed. A long list then only draws what did. */
export function reuse(before: TaskGroups | undefined, next: TaskGroups): TaskGroups {
  if (!before) return next
  const known = new Map(before.flatMap(({ items }) => items).map((item) => [item.task.id, item]))
  return next.map(({ group, items }, index) => {
    const same = items.map((item) => {
      const old = known.get(item.task.id)
      return old && sameItem(old, item) ? old : item
    })
    const last = before[index]
    const unchanged =
      last?.items.length === same.length && same.every((item, at) => item === last.items[at])
    return unchanged ? last : { group, items: same }
  })
}
