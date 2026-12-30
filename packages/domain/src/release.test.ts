import { expect, it } from 'vitest'
import { isNewer, publishedVersion, versionCode } from './release'

it('counts up with every kind of new version', () => {
  const versions = ['0.0.1', '0.1.0', '0.99.99', '1.0.0', '1.0.1', '1.1.0', '1.10.0', '2.0.0']
  const codes = versions.map((version) => versionCode(version) ?? 0)
  expect(codes).toEqual([...codes].sort((a, b) => a - b))
  expect(new Set(codes).size).toBe(versions.length)
  expect(versionCode('1.2.3')).toBe(10203)
})

it('knows only versions of three numbers', () => {
  for (const other of [
    '',
    '1',
    '1.0',
    '1.0.0.0',
    'v1.0.0',
    '1.0.0-dev',
    '01.0.0',
    '1.0.100',
    '1.0.x',
    ' 1.0.0',
  ])
    expect(versionCode(other), other).toBeNull()
})

it('compares by number, not by letter', () => {
  expect(isNewer('1.10.0', '1.9.0')).toBe(true)
  expect(isNewer('1.0.0', '1.0.0')).toBe(false)
  expect(isNewer('0.9.9', '1.0.0')).toBe(false)
  expect(isNewer('nonsense', '1.0.0')).toBe(false)
  expect(isNewer('2.0.0', 'nonsense')).toBe(false)
})

it('takes the version out of what our address says, and nothing that looks different', () => {
  expect(publishedVersion({ version: '1.2.0', android: { file: 'x' } })).toBe('1.2.0')
  for (const other of [
    null,
    undefined,
    [],
    '1.2.0',
    {},
    { version: 1 },
    { version: '<b>1.2.0</b>' },
    { version: ['1.2.0'] },
  ])
    expect(publishedVersion(other)).toBeNull()
})
