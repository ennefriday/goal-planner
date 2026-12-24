import { createFileRoute } from '@tanstack/react-router'
import { ReviewScreen } from '../review/screen'

export const Route = createFileRoute('/review')({ component: ReviewScreen })
