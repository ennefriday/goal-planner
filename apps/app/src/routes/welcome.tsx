import { createFileRoute } from '@tanstack/react-router'
import { Welcome } from '../onboarding/welcome'

export const Route = createFileRoute('/welcome')({ component: Welcome })
