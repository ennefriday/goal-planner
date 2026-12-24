import { createFileRoute } from '@tanstack/react-router'
import { SearchScreen } from '../search/search-screen'

export const Route = createFileRoute('/search')({ component: SearchScreen })
