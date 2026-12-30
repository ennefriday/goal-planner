import { defineConfig } from '@playwright/test'

/** The Android app itself, on a phone or an emulator that adb sees. APK names the test app to install. */
export default defineConfig({
  testDir: 'e2e/android',
  timeout: 8 * 60_000,
  expect: { timeout: 20_000 },
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  use: { trace: 'off' },
})
