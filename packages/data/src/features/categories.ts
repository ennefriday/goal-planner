import { categoryInput, categoryPatch, check, type Input } from '../input'
import type { Store } from '../store'
import { bySort, type Category, live } from '../tree'

export const categories = (store: Store) => ({
  create: (input: Input<typeof categoryInput>): Promise<string> =>
    store.write((writer) => writer.create('categories', check(categoryInput, input))),

  update: (id: string, patch: Input<typeof categoryPatch>): Promise<void> =>
    store.write(async (writer) => {
      await writer.need('categories', id)
      await writer.save('categories', id, check(categoryPatch, patch))
    }),

  /** Items in it stay, without a life area. */
  trash: (id: string): Promise<void> =>
    store.write(async (writer) => {
      await writer.need('categories', id)
      await writer.trash('categories', id)
    }),

  list: async (): Promise<Category[]> => live(await store.db.categories.toArray()).sort(bySort),
})
