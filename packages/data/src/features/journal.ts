import type { Day } from '@goalwren/domain'
import { fixedId } from '../ids'
import {
  check,
  type Input,
  InputError,
  journalInput,
  journalPatch,
  journalText,
  tagName,
} from '../input'
import type { Store, Writer } from '../store'
import type { Row } from '../tables'
import { live } from '../tree'
import { later } from '../wire'
import { trashItem } from './trash'

export type Entry = Row<'journal_entries'>
type Tag = Row<'tags'>

export interface EntryWithTags {
  entry: Entry
  tags: Tag[]
  /** The goal's name. Null without one, or while it is in the trash. */
  goal: string | null
  /** The same entry exists with another text, because it was changed in two places. */
  hasOtherVersion: boolean
}

/** A day of the journal: what was written, and whether there is a check-in to show with it. */
export interface JournalDay {
  day: Day
  entries: EntryWithTags[]
  checkedIn: boolean
}

export interface TagUse {
  id: string
  name: string
  /** How many entries have it. */
  entries: number
}

/** What a new entry starts with, besides its text. */
export type EntryStart = Input<typeof journalPatch> & { tagIds?: string[] }

/** An entry's versions share this: the id of the entry that the others were split off from. */
const rootOf = (entry: Entry) => entry.conflictOf ?? entry.id

export const hasWords = ({ title, plainText }: Pick<Entry, 'title' | 'plainText'>) =>
  Boolean(title?.trim() || plainText?.trim())

export function journal(store: Store) {
  const { db } = store

  const withTags = async (entries: Entry[]): Promise<EntryWithTags[]> => {
    const tags = new Map(live(await db.tags.toArray()).map((tag) => [tag.id, tag]))
    const ids = entries.map((entry) => entry.id)
    const links = live(await db.journal_entry_tags.where('entryId').anyOf(ids).toArray())
    const linked = entries.flatMap((entry) => entry.goalId ?? [])
    const goals = new Map(
      live((await db.goals.bulkGet([...new Set(linked)])).filter((goal) => goal !== undefined)).map(
        (goal) => [goal.id, goal.title],
      ),
    )
    const versions = new Map<string, number>()
    for (const entry of await versionsOf(entries)) {
      versions.set(rootOf(entry), (versions.get(rootOf(entry)) ?? 0) + 1)
    }
    return entries.map((entry) => ({
      entry,
      tags: links
        .filter((link) => link.entryId === entry.id)
        .flatMap((link) => tags.get(link.tagId) ?? [])
        .sort((a, b) => a.name.localeCompare(b.name)),
      goal: goals.get(entry.goalId ?? '') ?? null,
      hasOtherVersion: (versions.get(rootOf(entry)) ?? 0) > 1,
    }))
  }

  /** Every version there is of these entries, themselves included. The first ones come first. */
  const versionsOf = async (entries: Entry[]): Promise<Entry[]> => {
    const roots = [...new Set(entries.map(rootOf))]
    const first = (await db.journal_entries.bulkGet(roots)).filter((entry) => entry !== undefined)
    return live([
      ...first,
      ...(await db.journal_entries.where('conflictOf').anyOf(roots).toArray()),
    ])
  }

  /** Only what still exists: a goal or tag that went meanwhile must not keep the words from being saved. */
  const startOf = async ({ tagIds = [], ...patch }: EntryStart) => {
    const fields = check(journalPatch, patch)
    const goal = fields.goalId ? await db.goals.get(fields.goalId) : undefined
    const tags = live((await db.tags.bulkGet(tagIds)).filter((tag) => tag !== undefined))
    return {
      fields: { ...fields, goalId: goal && !goal.deletedAt ? goal.id : null },
      tagIds: tags.map((tag) => tag.id),
    }
  }

  const otherWithName = async (name: string, id?: string) =>
    live(await db.tags.toArray()).find(
      (tag) => tag.id !== id && tag.name.toLowerCase() === name.toLowerCase(),
    )

  const setTags = async (writer: Writer, entryId: string, tagIds: string[]) => {
    const old = live(await db.journal_entry_tags.where('entryId').equals(entryId).toArray())
    for (const link of old) {
      if (!tagIds.includes(link.tagId)) await writer.trash('journal_entry_tags', link.id)
    }
    for (const tagId of tagIds) {
      await writer.need('tags', tagId)
      const id = fixedId('journal_entry_tags', entryId, tagId)
      await writer.save('journal_entry_tags', id, { entryId, tagId, deletedAt: null })
    }
  }

  /** The server makes another version without its tags. Whichever the user keeps should have them. */
  const shareTags = async (writer: Writer, versions: Entry[]) => {
    const tagged = await withTags(versions)
    const tagIds = [...new Set(tagged.flatMap(({ tags }) => tags.map((tag) => tag.id)))]
    for (const { id } of versions) await setTags(writer, id, tagIds)
  }

  return {
    withTags,

    create: (input: Input<typeof journalInput>, tagIds: string[] = []): Promise<string> =>
      store.write(async (writer) => {
        const fields = check(journalInput, input)
        if (fields.goalId) await writer.need('goals', fields.goalId)
        const id = await writer.create('journal_entries', { day: writer.today, ...fields })
        await setTags(writer, id, tagIds)
        return id
      }),

    /**
     * Saves the text of an entry. `basedOn` is the `textChangeId` of the text the user started from, as the
     * editor loaded it or as the last save returned it. If another device changed the text since, both
     * versions are kept. Returns the id to base the next save on.
     *
     * With `start`, an entry that doesn't exist yet is made. One that went to the trash meanwhile comes back:
     * what someone is writing is never dropped.
     */
    saveText: (
      id: string,
      text: Input<typeof journalText>,
      basedOn: string | null,
      start?: EntryStart,
    ): Promise<string | null> =>
      store.write(async (writer) => {
        const fields = check(journalText, text)
        const old = await db.journal_entries.get(id)
        if (!old && !start) throw new InputError('This item no longer exists')
        if (!old && start) {
          const { fields: details, tagIds } = await startOf(start)
          const first = { day: writer.today, ...details, ...fields }
          const entry = await writer.save('journal_entries', id, first)
          await setTags(writer, id, tagIds)
          return entry.textChangeId
        }
        const restored = old?.deletedAt ? { deletedAt: null } : {}
        const changes = { ...fields, ...restored }
        return (await writer.save('journal_entries', id, changes, { base: basedOn })).textChangeId
      }),

    /** Changes the mood, day, kind or goal. This never makes a second version. */
    update: (id: string, patch: Input<typeof journalPatch>): Promise<void> =>
      store.write(async (writer) => {
        const fields = check(journalPatch, patch)
        await writer.need('journal_entries', id)
        if (fields.goalId) await writer.need('goals', fields.goalId)
        await writer.save('journal_entries', id, fields)
      }),

    setTags: (id: string, tagIds: string[]): Promise<void> =>
      store.write(async (writer) => {
        await writer.need('journal_entries', id)
        await setTags(writer, id, tagIds)
      }),

    trash: (id: string): Promise<void> =>
      store.write((writer) => trashItem(writer, 'journal_entries', id)),

    /** Puts an entry that was left without any words in the trash. Says whether it did. */
    trashIfEmpty: (id: string): Promise<boolean> =>
      store.write(async (writer) => {
        const entry = await db.journal_entries.get(id)
        if (!entry || entry.deletedAt || hasWords(entry)) return false
        await writer.trash('journal_entries', id)
        return true
      }),

    /**
     * The newest days with something to read, at least `limit` entries and check-ins if there are that many.
     * A day is never split. `more` says that there are older ones.
     */
    days: async (limit = 50): Promise<{ days: JournalDay[]; more: boolean }> => {
      const newest = <T extends Entry | Row<'check_ins'>>(rows: T[]) => ({
        rows: rows.slice(0, limit),
        // The oldest day that is surely complete, when there are more.
        from: rows.length > limit ? (rows[limit]?.day ?? '') : '',
      })
      const entries = newest(
        await db.journal_entries
          .orderBy('day')
          .reverse()
          .filter((entry) => !entry.deletedAt)
          .limit(limit + 1)
          .toArray(),
      )
      const checkIns = newest(
        await db.check_ins
          .orderBy('day')
          .reverse()
          .filter((row) => !row.deletedAt && row.mood !== null)
          .limit(limit + 1)
          .toArray(),
      )
      // The day where a list was cut is read again as a whole.
      const from = later(entries.from, checkIns.from)
      const all = live(await db.journal_entries.where('day').aboveOrEqual(from).toArray())
      const checked = new Set(
        live(await db.check_ins.where('day').aboveOrEqual(from).toArray())
          .filter((row) => row.mood !== null)
          .map((row) => row.day),
      )
      all.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      const byDay = new Map<Day, EntryWithTags[]>()
      for (const item of await withTags(all)) {
        byDay.set(item.entry.day, [...(byDay.get(item.entry.day) ?? []), item])
      }
      const days = [...new Set([...byDay.keys(), ...checked])].sort().reverse()
      return {
        days: days.map((day) => ({
          day,
          entries: byDay.get(day) ?? [],
          checkedIn: checked.has(day),
        })),
        more: from !== '',
      }
    },

    /** How many entries there are, counting no further than `enough`. */
    count: (enough: number): Promise<number> =>
      db.journal_entries
        .filter((entry) => !entry.deletedAt)
        .limit(enough)
        .count(),

    get: async (id: string): Promise<EntryWithTags | null> => {
      const entry = await db.journal_entries.get(id)
      if (!entry || entry.deletedAt) return null
      return (await withTags([entry]))[0] ?? null
    },

    /**
     * The entry and its other versions, made when its text changed in two places. First comes the one that kept
     * the entry's place, which is the one written last.
     */
    versions: async (id: string): Promise<Entry[]> => {
      const entry = await db.journal_entries.get(id)
      return entry ? versionsOf([entry]) : []
    },

    /** Keeps one version and puts the others in the trash. Returns those, so that they can be restored. */
    keepOnly: (id: string): Promise<string[]> =>
      store.write(async (writer) => {
        const versions = await versionsOf([await writer.need('journal_entries', id)])
        await shareTags(writer, versions)
        const others = versions.flatMap((version) => (version.id === id ? [] : version.id))
        for (const other of others) await writer.trash('journal_entries', other)
        return others
      }),

    /** Makes the versions of an entry ordinary entries that have nothing to do with each other. */
    keepVersions: (id: string): Promise<void> =>
      store.write(async (writer) => {
        const versions = await versionsOf([await writer.need('journal_entries', id)])
        await shareTags(writer, versions)
        for (const version of versions) {
          await writer.save('journal_entries', version.id, { conflictOf: null })
        }
      }),

    tags: async (): Promise<Tag[]> =>
      live(await db.tags.toArray()).sort((a, b) => a.name.localeCompare(b.name)),

    /** Every tag with how often it is used. */
    tagUse: async (): Promise<TagUse[]> => {
      const entries = await db.journal_entries
        .toCollection()
        .filter((e) => !e.deletedAt)
        .primaryKeys()
      const there = new Set(entries)
      const uses = new Map<string, number>()
      for (const { entryId, tagId } of live(await db.journal_entry_tags.toArray())) {
        if (there.has(entryId)) uses.set(tagId, (uses.get(tagId) ?? 0) + 1)
      }
      return live(await db.tags.toArray())
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(({ id, name }) => ({ id, name, entries: uses.get(id) ?? 0 }))
    },

    /** Returns the existing tag when there is one with this name. */
    createTag: (name: string): Promise<string> =>
      store.write(async (writer) => {
        const wanted = check(tagName, name)
        const same = await otherWithName(wanted)
        return same?.id ?? writer.create('tags', { name: wanted })
      }),

    renameTag: (id: string, name: string): Promise<void> =>
      store.write(async (writer) => {
        await writer.need('tags', id)
        const wanted = check(tagName, name)
        if (await otherWithName(wanted, id)) {
          throw new InputError('You already have a tag with this name')
        }
        await writer.save('tags', id, { name: wanted })
      }),

    removeTag: (id: string): Promise<void> =>
      store.write(async (writer) => {
        await writer.need('tags', id)
        await writer.trash('tags', id)
      }),

    /** Undoes `removeTag`. The entries that had it have it again. */
    restoreTag: (id: string): Promise<void> =>
      store.write(async (writer) => {
        await writer.save('tags', id, { deletedAt: null })
      }),
  }
}
