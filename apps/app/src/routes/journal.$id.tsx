import { Loading } from '@goalwren/ui/components'
import { createFileRoute } from '@tanstack/react-router'
import { Suspense } from 'react'
import { EntryPage } from '../journal/load-paper'
import { moodIn } from '../journal/search-params'

export const Route = createFileRoute('/journal/$id')({
  component: Entry,
  // The page is brought in ahead of time by `prepareWriting`. A file for this route alone would not be.
  codeSplitGroupings: [],
  validateSearch: (
    search: Record<string, unknown>,
  ): { mood?: number | undefined; new?: true | undefined } => ({
    ...moodIn(search),
    new: search.new === true ? true : undefined,
  }),
})

function Entry() {
  const { id } = Route.useParams()
  const { mood, new: isNew = false } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <Suspense fallback={<Loading label="Opening the entry">{null}</Loading>}>
      <EntryPage
        key={id}
        id={id}
        isNew={isNew}
        mood={mood}
        onMade={() => void navigate({ search: {}, replace: true, resetScroll: false })}
      />
    </Suspense>
  )
}
