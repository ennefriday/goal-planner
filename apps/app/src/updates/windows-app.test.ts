import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (file: string) =>
  JSON.parse(readFileSync(new URL(`../../src-tauri/${file}`, import.meta.url), 'utf8'))
const real = read('tauri.conf.json')
const test = read('tauri.dev.conf.json')

describe('the test app stays apart from the real one', () => {
  it('has its own name, id and address for reminders', () => {
    expect(test.identifier).toBe('app.goalwren.desktop.dev')
    expect(test.productName).not.toBe(real.productName)
    const schemes = [real, test].map(({ plugins }) => plugins['deep-link'].desktop.schemes)
    expect(schemes).toEqual([['goalwren'], ['goalwren-dev']])
  })

  // The native part also refuses for every id that ends in `.dev`.
  it('has no address to update from, whatever the real one has', () => {
    expect(test.plugins.updater.endpoints).toEqual([])
    expect(real.identifier).not.toMatch(/\.dev$/)
  })
})

describe('the toast activator, without which reminders vanish with their banner', () => {
  const text = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
  const ids = [
    ...text('src-tauri/installer.nsh').matchAll(/TOAST_ACTIVATOR "(\{[0-9a-f-]{36}\})"/g),
  ]

  it('is another one for each app', () => {
    expect(real.bundle.windows.nsis.installerHooks).toBe('installer.nsh')
    expect(text('src-tauri/installer.nsh')).toContain(`"\${BUNDLEID}" == "${real.identifier}"`)
    expect(new Set(ids.map(([, id]) => id)).size).toBe(2)
  })

  it('is what the check on a real Windows looks for', () => {
    expect(text('scripts/installed.ps1')).toContain(`$activator = '${ids[1]?.[1]}'`)
  })
})

describe('what the window may ask for', () => {
  const { permissions, windows, remote } = read('capabilities/main.json')

  it('is named one by one, and only the page inside the app may', () => {
    expect(windows).toEqual(['main'])
    expect(remote).toBeUndefined()
    for (const name of permissions) expect(name).toMatch(/^([a-z:]+:)?allow-/)
  })

  it('has nothing for files, programs or the web', () => {
    expect(permissions.join()).not.toMatch(/shell|fs:|process|http|opener|updater/)
  })
})
