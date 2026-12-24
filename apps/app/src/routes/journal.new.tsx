import { createFileRoute, redirect } from '@tanstack/react-router'
import { moodIn } from '../journal/search-params'

/** Gives the new entry its id straight away. After a reload, or the lock, the same address finds what was written. */
export const Route = createFileRoute('/journal/new')({
  validateSearch: moodIn,
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/journal/$id',
      params: { id: crypto.randomUUID() },
      search: { ...search, new: true },
      replace: true,
    })
  },
})
