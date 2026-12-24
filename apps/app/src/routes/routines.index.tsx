import { createFileRoute } from '@tanstack/react-router'
import { RoutineList } from '../routines/list'

export const Route = createFileRoute('/routines/')({ component: RoutineList })
