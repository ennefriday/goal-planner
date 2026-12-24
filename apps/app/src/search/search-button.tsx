import { iconButtonClass } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { Search } from 'lucide-react'

/** The way into search, for a title line. */
export const SearchButton = () => (
  <Link to="/search" aria-label="Search" title="Search" className={iconButtonClass}>
    <Search aria-hidden className="size-6" strokeWidth={2} />
  </Link>
)
