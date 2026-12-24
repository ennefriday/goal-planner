/**
 * Search over goals, plans, milestones, tasks, habits and routines, on the device. The journal stays out: it gets
 * its own search behind its lock.
 */
import type MiniSearch from 'minisearch'
import type { Store } from '../store'
import type { Category, Parented } from '../tree'
import { bySort, live } from '../tree'

export type FoundType = 'goals' | 'plans' | 'milestones' | 'tasks' | 'habits' | 'routines'

/** A piece of text, and whether it is one of the words that matched. */
export interface Marked {
  text: string
  match: boolean
}

export interface Found {
  type: FoundType
  id: string
  title: string
  /** The title again, cut up so the matched words can be shown. */
  marks: Marked[]
  /** A short piece of the text around a match. Null when only the title matched. */
  extract: Marked[] | null
  /** The name of the goal it is under. Null for a goal itself, or without one. */
  goal: string | null
  area: Category | null
  archived: boolean
}

export interface Find {
  /** The best matches first. */
  (text: string): Found[]
  /** These, in this order, for a list of what was opened before. What is gone is left out. */
  byKeys(keys: readonly string[]): Found[]
}

/** What one found thing is kept by. */
export const foundKey = ({ type, id }: { type: FoundType; id: string }) => `${type}:${id}`

export interface Item {
  key: string
  title: string
  /** Everything else that is searched: why, notes, checklist items, steps. */
  texts: string[]
}

const BETWEEN_WORDS = /[\n\r\p{Z}\p{P}]+/u
/** The same, but keeping what lies between, so text can be put back together. */
const WORDS_AND_BETWEEN = /([\n\r\p{Z}\p{P}]+)/u
/** Without accents and capitals: "ojúmọ́" and "Ojumo" are the same word. */
const fold = (word: string) =>
  word
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Whether every typed word begins a word of the text, for short names such as those of screens. */
export function beginsWords(text: string, typed: string): boolean {
  const words = text.split(BETWEEN_WORDS).map(fold)
  const asked = typed.split(BETWEEN_WORDS).map(fold).filter(Boolean)
  return asked.length > 0 && asked.every((part) => words.some((word) => word.startsWith(part)))
}

/** Short words have to be right. Longer ones may have a slip or two. */
const slips = (word: string) => (word.length < 4 ? false : word.length < 6 ? 1 : 2)

export function createIndex(Search: typeof MiniSearch) {
  const index = new Search<{ key: string; title: string; body: string }>({
    idField: 'key',
    fields: ['title', 'body'],
    tokenize: (text) => text.split(BETWEEN_WORDS),
    processTerm: (word) => fold(word) || null,
    searchOptions: { prefix: true, fuzzy: slips, combineWith: 'AND', boost: { title: 3 } },
  })
  const known = new Map<string, string>()

  return {
    /** Brings the index in line with what there is now, touching only what differs. */
    update(items: readonly Item[]): void {
      const gone = new Set(known.keys())
      const added = []
      for (const { key, title, texts } of items) {
        gone.delete(key)
        const body = texts.join('\n')
        const text = `${title}\n${body}`
        const before = known.get(key)
        if (before === text) continue
        if (before !== undefined) index.discard(key)
        known.set(key, text)
        added.push({ key, title, body })
      }
      for (const key of gone) {
        index.discard(key)
        known.delete(key)
      }
      index.addAll(added)
    },
    search: (text: string) =>
      index.search(text).map(({ id, terms }) => ({ key: id as string, words: new Set(terms) })),
  }
}

export function mark(text: string, words: ReadonlySet<string>): Marked[] {
  const parts: Marked[] = []
  for (const piece of text.split(WORDS_AND_BETWEEN)) {
    if (!piece) continue
    const match = words.has(fold(piece))
    const last = parts.at(-1)
    if (last && !match && !last.match) last.text += piece
    else parts.push({ text: piece, match })
  }
  return parts
}

const BEFORE = 30
const LENGTH = 90

/** About one line or two around the first match, cut between words. */
export function extractOf(texts: readonly string[], words: ReadonlySet<string>): Marked[] | null {
  for (const raw of texts) {
    const text = raw.replace(/\s+/g, ' ').trim()
    let at = 0
    for (const piece of text.split(WORDS_AND_BETWEEN)) {
      if (!words.has(fold(piece))) {
        at += piece.length
        continue
      }
      const start = at <= BEFORE ? 0 : Math.min(at, text.indexOf(' ', at - BEFORE) + 1 || at)
      let end = start + LENGTH
      const space = text.lastIndexOf(' ', end)
      if (end < text.length && space > at) end = space
      const cut = text.slice(start, end)
      return mark(`${start > 0 ? '…' : ''}${cut}${end < text.length ? '…' : ''}`, words)
    }
  }
  return null
}

interface About extends Item {
  type: FoundType
  id: string
  goal: string | null
  area: Category | null
  archived: boolean
}

/** Everything that can be found, with what a result shows besides the matched words. */
async function everything({ db }: Store): Promise<About[]> {
  const [goals, plans, milestones, tasks, checklist, habits, routines, routineSteps, categories] =
    await Promise.all([
      db.goals.toArray(),
      db.plans.toArray(),
      db.milestones.toArray(),
      db.tasks.toArray(),
      db.checklist_items.toArray(),
      db.habits.toArray(),
      db.routines.toArray(),
      db.routine_steps.toArray(),
      db.categories.toArray(),
    ])

  const byId = new Map<string, Parented>(
    [...plans, ...milestones, ...tasks].map((row) => [row.id, row]),
  )
  const goalById = new Map(goals.map((goal) => [goal.id, goal]))
  const areaById = new Map(categories.map((category) => [category.id, category]))
  const checked = new Map<string, string[]>()
  for (const { taskId, title } of live(checklist)) {
    checked.set(taskId, [...(checked.get(taskId) ?? []), title])
  }

  const steps = new Map<string, string[]>()
  for (const { routineId, title } of live(routineSteps).sort(bySort)) {
    if (title) steps.set(routineId, [...(steps.get(routineId) ?? []), title])
  }

  // As `goalIdOf` does, without asking the database once per item.
  const goalOf = (item: Parented) => {
    let current: Parented | undefined = item
    while (current && !current.goalId) {
      current = byId.get(current.taskId ?? current.milestoneId ?? current.planId ?? '')
    }
    return goalById.get(current?.goalId ?? '')
  }

  const about = (
    type: FoundType,
    row: Parented & { id: string; archivedAt?: string | null },
    title: string,
    texts: (string | null)[],
  ): About => {
    const goal = type === 'goals' ? goalById.get(row.id) : goalOf(row)
    return {
      key: `${type}:${row.id}`,
      type,
      id: row.id,
      title,
      texts: texts.filter((text) => text !== null),
      goal: type === 'goals' || !goal || goal.deletedAt ? null : goal.title,
      area: areaById.get((goal ? goal.categoryId : row.categoryId) ?? '') ?? null,
      archived: Boolean(row.archivedAt),
    }
  }

  return [
    ...live(goals).map((goal) => about('goals', goal, goal.title, [goal.why, goal.notes])),
    ...live(plans).map((plan) => about('plans', plan, plan.title, [plan.notes])),
    ...live(milestones).map((row) => about('milestones', row, row.title, [])),
    ...live(tasks).map((task) =>
      about('tasks', task, task.title, [task.notes, ...(checked.get(task.id) ?? [])]),
    ),
    ...live(habits).map((habit) => about('habits', habit, habit.name, [])),
    // The habits in it are found themselves.
    ...live(routines).map((routine) =>
      about('routines', routine, routine.name, steps.get(routine.id) ?? []),
    ),
  ]
}

/** Gives an index of its own, loaded when search is first opened and not with the app. */
export function indexLoader() {
  let loading: Promise<ReturnType<typeof createIndex>> | undefined
  return () => {
    loading ??= import('minisearch').then(
      (module) => createIndex(module.default),
      (error: unknown) => {
        loading = undefined
        throw error
      },
    )
    return loading
  }
}

export function search(store: Store) {
  const load = indexLoader()

  return {
    /**
     * Gets search ready, and returns it. Run it through `watch`: the index then follows every change, also
     * one that arrives by sync.
     */
    open: async (): Promise<Find> => {
      // Read first: `watch` only notices reads made before waiting for anything outside the database.
      const all = await everything(store)
      const index = await load()
      index.update(all)
      const byKey = new Map(all.map((item) => [item.key, item]))
      const found = (key: string, words: ReadonlySet<string>): Found[] => {
        const item = byKey.get(key)
        if (!item) return []
        const { type, id, title, texts, goal, area, archived } = item
        const extract = extractOf(texts, words)
        return [{ type, id, title, marks: mark(title, words), extract, goal, area, archived }]
      }
      return Object.assign(
        (text: string) => index.search(text).flatMap(({ key, words }) => found(key, words)),
        { byKeys: (keys: readonly string[]) => keys.flatMap((key) => found(key, new Set())) },
      )
    },
  }
}
