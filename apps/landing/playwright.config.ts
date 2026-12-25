import { defineConfig, devices } from '@playwright/test'
import { LAUNCHED } from './e2e/launched'

const port = Number(process.env.E2E_PORT ?? 4811)
const phone = { ...devices['iPhone 15'], locale: 'en-GB' }
const desktop = { ...devices['Desktop Chrome'], locale: 'en-GB' }

/**
 * The page as built, twice: as it is, and as if everything was out. Both are served with their real headers. In WebKit, the
 * engine of Safari, it runs only where that is installed: `WEBKIT=1`, as on GitHub.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  use: { trace: 'off', baseURL: `http://localhost:${port}` },
  metadata: { launched: `http://localhost:${port + 1}` },
  webServer: [
    {
      command: `pnpm build && node e2e/server.ts dist ${port}`,
      url: `http://localhost:${port}`,
      reuseExistingServer: false,
    },
    {
      command: `pnpm build && node e2e/server.ts dist-launched ${port + 1}`,
      url: `http://localhost:${port + 1}`,
      env: { LANDING_OUT: './dist-launched', LANDING_CONFIG: JSON.stringify(LAUNCHED) },
      reuseExistingServer: false,
    },
  ],
  projects: process.env.WEBKIT
    ? [
        { name: 'webkit-phone', use: phone },
        { name: 'webkit-desktop', use: { ...devices['Desktop Safari'], locale: 'en-GB' } },
      ]
    : [
        { name: 'phone', use: { ...phone, defaultBrowserType: 'chromium' } },
        { name: 'desktop', use: desktop },
      ],
})
