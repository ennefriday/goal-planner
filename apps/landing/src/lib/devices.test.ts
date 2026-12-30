import { expect, test } from 'vitest'
import type { Config } from '../config'
import { DEVICES, guessDevice, offerFor } from './devices'

const NOTHING: Config = {
  site: null,
  android: null,
  windows: null,
  webApp: null,
  formKey: null,
  crashReports: null,
}

test('a device without anything to get has no button', () => {
  for (const device of DEVICES) expect(offerFor(device, NOTHING)).toBeNull()
})

test('a button says what it brings', () => {
  const android = {
    version: '1.2.0',
    date: '2027-01-05',
    bytes: 24_400_000,
    url: 'https://a.example/goalwren.apk',
  }
  expect(offerFor('android', { ...NOTHING, android })).toEqual({
    label: 'Download for Android',
    url: android.url,
    about: 'Version 1.2.0, 24 MB, 5 January 2027',
  })
  expect(offerFor('windows', { ...NOTHING, android })).toBeNull()
  expect(offerFor('iphone', { ...NOTHING, webApp: 'https://app.a.example/' })?.about).toBe(
    'On your iPhone: app.a.example',
  )
})

test('the device is guessed from what the browser says', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.0 Safari/605.1.15'
  expect(guessDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe('iphone')
  expect(guessDevice(mac, 5)).toBe('iphone')
  expect(guessDevice(mac, 0)).toBe('android')
  expect(guessDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10)).toBe('windows')
  expect(guessDevice('Mozilla/5.0 (Linux; Android 16; Pixel 7)', 5)).toBe('android')
})
