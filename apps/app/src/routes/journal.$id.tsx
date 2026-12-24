import { createFileRoute } from '@tanstack/react-router'
import { EntryPage } from '../journal/entry-page'
import { moodIn } from '../journal/search-params'

export const Route = createFileRoute('/journal/$id')({
  component: Entry,
  validateSearch: (search: Record<string, unknown>): { mood?: number; new?: true } => ({
    ...moodIn(search),
    ...(search.new === true && { new: true }),
  }),
})

function Entry() {
  const { id } = Route.useParams()
  const { mood, new: isNew = false } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <EntryPage
      key={id}
      id={id}
      isNew={isNew}
      mood={mood}
      onMade={() => void navigate({ search: {}, replace: true, resetScroll: false })}
    />
  )
}
