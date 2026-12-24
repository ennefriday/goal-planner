import { iconButtonClass } from '@goalwren/ui/components'
import { Search } from 'lucide-react'
import { openSearch, searchKey, useKeyHints } from '../shell/keys/store'

/** The way into search, for a title line. */
export function SearchButton() {
  const hints = useKeyHints()
  return (
    <button
      type="button"
      aria-label="Search"
      aria-haspopup="dialog"
      title={hints ? `Search (${searchKey()})` : 'Search'}
      onClick={openSearch}
      className={iconButtonClass}
    >
      <Search aria-hidden className="size-6" strokeWidth={2} />
    </button>
  )
}
