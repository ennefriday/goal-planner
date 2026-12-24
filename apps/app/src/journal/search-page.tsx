import type { EntryFilter } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Loading,
  Skeleton,
  TextField,
} from '@goalwren/ui/components'
import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowLeft, SlidersHorizontal } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { countWords, useWords } from '../search/search-screen'
import { Screen } from '../shell/screen'
import { EntryCard } from './entry-card'
import { FilterSheet } from './filter-sheet'
import { dayTitle } from './words'

const PAGE = 30

type SearchPageProps = { filter: EntryFilter; onFilter: (filter: EntryFilter) => void }

/** Finds entries by their words, and by tag, mood, kind and goal. */
export function SearchPage({ filter, onFilter }: SearchPageProps) {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const navigate = useNavigate()
  const today = useToday()
  const [words, setWords] = useWords()
  const [tries, setTries] = useState(0)
  const [filtering, setFiltering] = useState(false)
  const { value: find, error } = useLive((data) => data.journalSearch.open(), [tries])
  const field = useRef<HTMLInputElement>(null)
  const count = Object.values(filter).filter(Boolean).length
  // Typing stays quick in a long journal: the list may be a moment behind the words.
  const wanted = useDeferredValue(words)
  const asked = wanted.trim() !== '' || count > 0
  const found = useMemo(
    () => (asked ? find?.(wanted, filter) : undefined),
    [find, wanted, filter, asked],
  )
  const question = JSON.stringify([wanted, filter])
  const [shown, setShown] = useState({ question, most: PAGE })
  const most = shown.question === question ? shown.most : PAGE

  // Ready to type on arrival. Coming back to results, the keyboard stays out of their way.
  useEffect(() => {
    if (!field.current?.value) field.current?.focus({ preventScroll: true })
  }, [])

  return (
    <Screen
      narrow
      title="Search your journal"
      bar={
        <div className="-mx-2.5 flex pb-2">
          <IconButton
            icon={ArrowLeft}
            label="Back"
            onClick={() => (canGoBack ? router.history.back() : navigate({ to: '/journal' }))}
          />
        </div>
      }
    >
      <search>
        <form
          noValidate
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            field.current?.blur()
          }}
        >
          <div className="min-w-0 flex-1 basis-56">
            <TextField
              ref={field}
              type="search"
              name="search"
              label="Words"
              enterKeyHint="search"
              value={words}
              onChange={(event) => setWords(event.target.value)}
            />
          </div>
          <Button variant="quiet" icon={SlidersHorizontal} onClick={() => setFiltering(true)}>
            {count > 0 ? `Filters (${count})` : 'Filters'}
          </Button>
        </form>
      </search>
      <p role="status" className="pt-3 text-label text-muted empty:pt-0">
        {found && countWords(found.length)}
      </p>
      {error ? (
        <ErrorState title="Search couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. It is all still on this device.
        </ErrorState>
      ) : !asked ? (
        <div className="pt-4">
          <EmptyState>Find entries by any word, or by tag, mood, kind or goal.</EmptyState>
        </div>
      ) : !found || !today ? (
        <Loading>
          <div className="flex flex-col gap-2.5 pt-3">
            <Skeleton shape="tile" />
            <Skeleton shape="tile" />
          </div>
        </Loading>
      ) : (
        <>
          <ul aria-label="Entries found" className="flex flex-col gap-2.5 pt-3">
            {found.slice(0, most).map((item) => (
              <li key={item.entry.id}>
                <EntryCard
                  item={item}
                  marks={item.marks}
                  extract={item.extract}
                  day={dayTitle(item.entry.day, today)}
                />
              </li>
            ))}
          </ul>
          {found.length > most && (
            <div className="pt-4">
              <Button
                variant="quiet"
                wide
                onClick={() => setShown({ question, most: most + PAGE })}
              >
                Show more
              </Button>
            </div>
          )}
        </>
      )}
      <FilterSheet
        open={filtering}
        onClose={() => setFiltering(false)}
        filter={filter}
        onFilter={onFilter}
        found={asked ? found?.length : undefined}
      />
    </Screen>
  )
}
