import { defineConfig, devices } from '@playwright/test'

const iPhone = { ...devices['iPhone 15'], locale: 'en-GB', timezoneId: 'Africa/Lagos' }

/**
 * The web version: built as for Cloudflare, and served with the same headers. Everything runs in Chromium. In WebKit,
 * the engine of Safari, only `safari.spec.ts` does, and only where WebKit is installed: `WEBKIT=1`, as on GitHub.
 */
export default defineConfig({
  testDir: 'e2e/web',
  globalSetup: './e2e/web/build.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  use: { trace: 'off' },
  projects: process.env.WEBKIT
    ? [{ name: 'webkit', testMatch: 'safari.spec.ts', use: iPhone }]
    : // The whole browser: the smaller one that tests get otherwise shows no notifications.
      [{ name: 'chromium', use: { ...iPhone, browserName: 'chromium', channel: 'chromium' } }],
})
