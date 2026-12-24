import { createFileRoute } from '@tanstack/react-router'
import { SearchPage } from '../journal/search-page'
import { filterIn } from '../journal/search-params'

export const Route = createFileRoute('/journal/search')({
  component: Search,
  validateSearch: filterIn,
})

function Search() {
  const navigate = Route.useNavigate()
  return (
    <SearchPage
      filter={Route.useSearch()}
      onFilter={(filter) => void navigate({ search: filter, replace: true, resetScroll: false })}
    />
  )
}
