import { expect, it } from 'vitest'
import { readBrowser, wayIn } from './browser'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const ANDROID =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
const APP = 'https://example.com/goalwren.apk'

const way = (userAgent: string, more: object = {}, app = APP) =>
  wayIn(readBrowser({ userAgent, platform: '', maxTouchPoints: 0, installed: false, ...more }), app)

it.each([
  ['Safari', `${IPHONE} Version/26.2 Mobile/15E148 Safari/604.1`, { by: 'safari', version: 26 }],
  [
    'an older one',
    `${IPHONE} Version/17.4 Mobile/15E148 Safari/604.1`,
    { by: 'safari', version: 17 },
  ],
  ['Chrome', `${IPHONE} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`, { by: 'open-safari' }],
  ['Firefox', `${IPHONE} FxiOS/145.0 Mobile/15E148 Safari/605.1.15`, { by: 'open-safari' }],
  ['Edge', `${IPHONE} Version/18.0 EdgiOS/143.0 Mobile/15E148 Safari/604.1`, { by: 'open-safari' }],
  [
    'DuckDuckGo',
    `${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1 Ddg/26.0`,
    { by: 'open-safari' },
  ],
  ['a link in another app', `${IPHONE} Mobile/15E148`, { by: 'open-safari' }],
])('on an iPhone in %s', (_, userAgent, expected) => {
  expect(way(userAgent)).toEqual(expected)
  expect(way(userAgent, { installed: true })).toBeNull()
})

it('an iPad says it is a Mac, and is told apart by its touch screen', () => {
  const userAgent = `${MAC} Version/26.0 Safari/605.1.15`
  const mac = { platform: 'MacIntel' }
  expect(way(userAgent, { ...mac, maxTouchPoints: 5 })).toEqual({ by: 'safari', version: 26 })
  expect(way(userAgent, mac)).toBeNull()
})

it('an Android phone is shown the app as soon as there is one', () => {
  expect(way(ANDROID)).toEqual({ by: 'android' })
  expect(way(ANDROID, {}, '')).toBeNull()
})

it('a computer goes straight in', () => {
  expect(way(WINDOWS)).toBeNull()
})
