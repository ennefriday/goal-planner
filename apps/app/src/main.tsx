import { startAuth } from '@goalwren/platform/auth'
import { followBackButton } from '@goalwren/platform/back-button'
import { removeSharedFiles } from '@goalwren/platform/save-file'
import { startIconMotion } from '@goalwren/ui/components'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { startReminders } from './reminders/start'
import { routeTree } from './routeTree.gen'
import './styles.css'
import { startTheme } from './theme'
import { startUpdates } from './updates/updates'
import { startWebVersion } from './web/start'

// The component gallery is for development only. The build drops this line and the files behind it.
if (import.meta.env.DEV) (await import('./dev/routes')).addDevRoutes(routeTree)

const router = createRouter({
  routeTree,
  scrollRestoration: true,
  // Fetches the code behind every link on the screen, so the tabs still open when the connection goes.
  defaultPreload: 'render',
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

startTheme()
startIconMotion()
startReminders()
startUpdates()
void startAuth()
if (import.meta.env.MODE === 'web') startWebVersion()
void followBackButton()
// An export that was shared last time is not left lying in the cache.
void removeSharedFiles()

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root')

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
