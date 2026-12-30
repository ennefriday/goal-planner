/**
 * Says which lines of our code the places in a crash report are. Get the version of the report first
 * (docs/setup/crash-reports.md, "Reading a report"), then:
 *
 *   SOURCE_MAPS=maps pnpm --filter @goalwren/app build
 *   node apps/app/scripts/crash/where.ts apps/app/maps index-BVogViyd.js:1:4711 …
 */
import { existsSync, readFileSync } from 'node:fs'
import { SourceMap } from 'node:module'
import { join } from 'node:path'

const [folder = '', ...places] = process.argv.slice(2)
if (places.length === 0) {
  console.error('Give the folder with the maps, and places such as index-BVogViyd.js:1:4711')
  process.exit(1)
}

const maps = new Map<string, SourceMap | null>()
function mapOf(file: string): SourceMap | null {
  const known = maps.get(file)
  if (known !== undefined) return known
  const path = join(folder, 'assets', `${file}.map`)
  const map = existsSync(path) ? new SourceMap(JSON.parse(readFileSync(path, 'utf8'))) : null
  maps.set(file, map)
  return map
}

let isMissing = false
for (const place of places) {
  const [, file, line, column] = /([\w.~-]+\.js):(\d+):(\d+)$/.exec(place) ?? []
  const map = file ? mapOf(file) : null
  // A report counts from 1, a map from 0.
  const found = map?.findEntry(Number(line) - 1, Number(column) - 1)
  if (found && 'originalSource' in found) {
    const source = found.originalSource.replace(/^.*?(?=(apps|packages|node_modules)\/)/, '')
    console.log(`${place}  ${source}:${found.originalLine + 1}:${found.originalColumn + 1}`)
  } else {
    isMissing = true
    console.log(`${place}  ${map ? 'nothing there' : 'not a file of this version'}`)
  }
}
process.exit(isMissing ? 1 : 0)
