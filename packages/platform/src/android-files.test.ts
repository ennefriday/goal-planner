import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const read = (path: string) =>
  readFileSync(
    new URL(`../../../apps/app/android/app/src/main/${path}`, import.meta.url),
    'utf8',
  ).replace(/<!--.*?-->/gs, '')
const manifest = read('AndroidManifest.xml')
const tag = (name: string) => new RegExp(`<${name}\\s[^>]*>`).exec(manifest)?.[0] ?? ''

it('nothing of the app is copied, neither into a backup nor to another phone', () => {
  expect(tag('application')).toContain('android:allowBackup="false"')
  expect(tag('application')).toContain('android:dataExtractionRules="@xml/data_extraction_rules"')
  const rules = read('res/xml/data_extraction_rules.xml')
  expect(rules).not.toContain('<include')
  for (const way of ['cloud-backup', 'device-transfer', 'cross-platform-transfer']) {
    const [, part = ''] = new RegExp(`<${way}[^>]*>(.*?)</${way}>`, 's').exec(rules) ?? []
    const excluded = [...part.matchAll(/<exclude domain="(\w+)" path="\." \/>/g)].map(
      ([, it]) => it,
    )
    const own = ['root', 'file', 'database', 'sharedpref']
    expect(excluded, way).toEqual([...own, 'external', ...own.map((each) => `device_${each}`)])
  }
})

it('another app can’t put its screen into Goalwren’s task', () => {
  expect(tag('activity')).toContain('android:name=".MainActivity"')
  expect(tag('activity')).toContain('android:taskAffinity=""')
})

it('only the files of an export can be handed to another app', () => {
  const paths = [...read('res/xml/file_paths.xml').matchAll(/<[\w-]+ name=[^>]*>/g)].map(
    ([it]) => it,
  )
  expect(paths).toEqual(['<cache-path name="export" path="export/" />'])
  // Where the export is written.
  const source = readFileSync(new URL('./save-file.ts', import.meta.url), 'utf8')
  expect(source).toContain("const FOLDER = 'export'")
  expect(source).toContain('directory: Directory.Cache')
})
