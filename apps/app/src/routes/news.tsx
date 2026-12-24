import { createFileRoute } from '@tanstack/react-router'
import { NewsPage } from '../news/page'

export const Route = createFileRoute('/news')({ component: NewsPage })
