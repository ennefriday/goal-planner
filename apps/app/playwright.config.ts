import { defineConfig, devices } from '@playwright/test'
import { CRASH_REPORTS } from './e2e/crashes/address'

const phone = devices['Pixel 7']
const desktop = devices['Desktop Chrome']

// The app is tested as built. The component gallery only exists in development, so it is tested on
// the development server (one you already have open is used), which also runs every effect twice and so catches more mistakes.
// Set the two ports when another copy of the project is already using these.
const appPort = process.env.E2E_APP_PORT ?? '4173'
const galleryPort = process.env.E2E_GALLERY_PORT ?? '5173'
const APP = `http://localhost:${appPort}`
const GALLERY = `http://localhost:${galleryPort}`
const components = { testDir: 'e2e/components' }
// The web version and the Android app have configurations of their own: playwright.web.config.ts and
// playwright.android.config.ts.
const app = { testIgnore: ['components/**', 'web/**', 'android/**'] }

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  use: { trace: 'off' },
  webServer: [
    {
      command: `pnpm build && pnpm preview --port ${appPort} --strictPort`,
      url: APP,
      // In place of our page and of Sentry, and nobody can ever have them (e2e/updates, e2e/crashes).
      env: { VITE_SITE: 'https://goalwren.invalid', VITE_CRASH_REPORTS: CRASH_REPORTS },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm dev --port ${galleryPort} --strictPort`,
      url: GALLERY,
      reuseExistingServer: !process.env.CI,
    },
  ],
  projects: [
    { name: 'phone', ...app, use: { ...phone, baseURL: APP } },
    { name: 'desktop', ...app, use: { ...desktop, baseURL: APP } },
    { name: 'components-phone', ...components, use: { ...phone, baseURL: GALLERY } },
    { name: 'components-desktop', ...components, use: { ...desktop, baseURL: GALLERY } },
  ],
})
