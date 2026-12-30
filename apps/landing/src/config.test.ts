import { expect, test } from 'vitest'
import { downloads } from './config'

test('the buttons get their version, date, size and file from the release', () => {
  const file = (name: string) => ({ file: name, bytes: 11_400_000 })
  const release = {
    version: '1.2.0',
    published: '2027-01-31T10:00:00.000Z',
    android: file('Goalwren-1.2.0.apk'),
    windows: file('Goalwren_1.2.0_x64-setup.exe'),
  }
  const same = { version: '1.2.0', date: '2027-01-31', bytes: 11_400_000 }
  expect(downloads(release)).toEqual({
    android: { ...same, url: '/download/Goalwren-1.2.0.apk' },
    windows: { ...same, url: '/windows/Goalwren_1.2.0_x64-setup.exe' },
  })
})

test('before the first one there are none', () => {
  expect(downloads(null)).toEqual({ android: null, windows: null })
})
