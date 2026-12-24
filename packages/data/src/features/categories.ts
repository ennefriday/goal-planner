import { categoryInput, categoryPatch, check, type Input, InputError } from '../input'
import type { Store, Writer } from '../store'
import { bySort, type Category, live } from '../tree'

/** The user's own areas are ordered after the ten default ones, which hold 1 to 10. */
const FIRST_OWN = 100

/** Two areas with one name could not be told apart. */
async function checkName(writer: Writer, name: string, except?: string): Promise<void> {
  const wanted = name.toLocaleLowerCase()
  const same = live(await writer.db.categories.toArray()).find(
    (area) => area.id !== except && area.name.toLocaleLowerCase() === wanted,
  )
  if (same) {
    const message = `You already have “${same.name}”.`
    throw new InputError(message, { name: message })
  }
}

async function needOwn(writer: Writer, id: string): Promise<void> {
  const area = await writer.need('categories', id)
  if (area.isDefault) throw new InputError('This area comes with Goalwren and stays')
}

export const categories = (store: Store) => ({
  create: (input: Input<typeof categoryInput>): Promise<string> =>
    store.write(async (writer) => {
      const fields = check(categoryInput, input)
      await checkName(writer, fields.name)
      return writer.create('categories', fields)
    }),

  update: (id: string, patch: Input<typeof categoryPatch>): Promise<void> =>
    store.write(async (writer) => {
      await needOwn(writer, id)
      const fields = check(categoryPatch, patch)
      if (fields.name !== undefined) await checkName(writer, fields.name, id)
      await writer.save('categories', id, fields)
    }),

  /** It leaves the lists. What is in it stays in it, and keeps its colour. */
  trash: (id: string): Promise<void> =>
    store.write(async (writer) => {
      await needOwn(writer, id)
      await writer.trash('categories', id)
    }),

  restore: (id: string): Promise<void> =>
    store.write(async (writer) => {
      await writer.save('categories', id, { deletedAt: null })
    }),

  /** The user's own areas in the order they want. */
  reorder: (ids: string[]): Promise<void> =>
    store.write(async (writer) => {
      for (const [index, id] of ids.entries()) {
        await needOwn(writer, id)
        await writer.save('categories', id, { sort: FIRST_OWN + index })
      }
    }),

  /** The areas to choose from. */
  list: async (): Promise<Category[]> => live(await store.db.categories.toArray()).sort(bySort),

  /** Also the deleted ones, which items can still be in. */
  all: async (): Promise<Category[]> => (await store.db.categories.toArray()).sort(bySort),
})
