import { createFileRoute } from '@tanstack/react-router'
import { JournalList } from '../journal/list'

export const Route = createFileRoute('/journal/')({ component: JournalList })
