import { startAuth } from '@goalwren/platform/auth'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { startReminderTests } from './reminders/test-log'
import { routeTree } from './routeTree.gen'
import './styles.css'
import { startTheme } from './theme'

// The component gallery is for development only. The build drops this line and the files behind it.
if (import.meta.env.DEV) (await import('./dev/routes')).addDevRoutes(routeTree)

const router = createRouter({ routeTree, scrollRestoration: true })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

startTheme()
startReminderTests()
void startAuth()

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root')

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
