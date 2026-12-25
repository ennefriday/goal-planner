import type { Page } from '@playwright/test'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
export const AGENTS = {
  safari: `${IPHONE} Version/26.2 Mobile/15E148 Safari/604.1`,
  olderSafari: `${IPHONE} Version/17.4 Mobile/15E148 Safari/604.1`,
  chrome: `${IPHONE} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`,
  android:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  computer:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
}

/** The next pages are opened from the home screen of an iPhone. */
export const fromHomeScreen = (page: Page) =>
  page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
