import { fixedId } from '../ids'
import { check, type Input, journalInput, journalPatch, journalText, tagName } from '../input'
import type { Store, Writer } from '../store'
import type { Row } from '../tables'
import { live } from '../tree'
import { trashItem } from './trash'

export type Entry = Row<'journal_entries'>
type Tag = Row<'tags'>

export interface EntryWithTags {
  entry: Entry
  tags: Tag[]
}

export function journal(store: Store) {
  const { db } = store

  const withTags = async (entries: Entry[]): Promise<EntryWithTags[]> => {
    const tags = new Map(live(await db.tags.toArray()).map((tag) => [tag.id, tag]))
    const ids = entries.map((entry) => entry.id)
    const links = live(await db.journal_entry_tags.where('entryId').anyOf(ids).toArray())
    return entries.map((entry) => ({
      entry,
      tags: links
        .filter((link) => link.entryId === entry.id)
        .flatMap((link) => tags.get(link.tagId) ?? [])
        .sort((a, b) => a.name.localeCompare(b.name)),
    }))
  }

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

  return {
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
     */
    saveText: (
      id: string,
      text: Input<typeof journalText>,
      basedOn: string | null,
    ): Promise<string | null> =>
      store.write(async (writer) => {
        await writer.need('journal_entries', id)
        const fields = check(journalText, text)
        return (await writer.save('journal_entries', id, fields, { base: basedOn })).textChangeId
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

    /** Newest first. A day is never split: ask for more with `before` set to the last entry's day. */
    list: async ({ limit = 50, before = '\uffff' } = {}): Promise<EntryWithTags[]> => {
      const page = db.journal_entries.where('day').below(before).reverse()
      const isLive = (entry: Entry) => !entry.deletedAt
      const last = (await page.filter(isLive).limit(limit).toArray()).at(-1)
      if (!last) return []
      const entries = await db.journal_entries
        .where('day')
        .between(last.day, before)
        .filter(isLive)
        .toArray()
      entries.sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt))
      return withTags(entries)
    },

    get: async (id: string): Promise<EntryWithTags | null> => {
      const entry = await db.journal_entries.get(id)
      if (!entry || entry.deletedAt) return null
      return (await withTags([entry]))[0] ?? null
    },

    /** The other versions of an entry, made when its text changed in two places. */
    otherVersions: async (id: string): Promise<Entry[]> =>
      live(await db.journal_entries.where('conflictOf').equals(id).toArray()),

    tags: async (): Promise<Tag[]> =>
      live(await db.tags.toArray()).sort((a, b) => a.name.localeCompare(b.name)),

    /** Returns the existing tag when there is one with this name. */
    createTag: (name: string): Promise<string> =>
      store.write(async (writer) => {
        const wanted = check(tagName, name)
        const same = live(await db.tags.toArray()).find(
          (tag) => tag.name.toLowerCase() === wanted.toLowerCase(),
        )
        return same?.id ?? writer.create('tags', { name: wanted })
      }),

    renameTag: (id: string, name: string): Promise<void> =>
      store.write(async (writer) => {
        await writer.need('tags', id)
        await writer.save('tags', id, { name: check(tagName, name) })
      }),

    removeTag: (id: string): Promise<void> =>
      store.write(async (writer) => {
        await writer.need('tags', id)
        await writer.trash('tags', id)
      }),
  }
}
