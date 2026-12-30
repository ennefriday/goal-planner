/**
 * For reading a crash report: which line of our code a place in a built file is. `SOURCE_MAPS=<folder> pnpm build` puts the
 * maps into that folder, and never into the app or onto the web. Without the variable the build does nothing of this. The
 * app's own files are the same either way.
 */
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { debugId } from '../../../../packages/platform/src/crash-service.ts'

const TO = process.env.SOURCE_MAPS

export const sourceMaps = (): Plugin => ({
  name: 'goalwren-source-maps',
  apply: 'build',
  // "hidden": nothing in the app says that there is one.
  config: () => ({ build: { sourcemap: TO ? 'hidden' : false } }),
  writeBundle: {
    // Before the web version looks at what is in its folder.
    order: 'pre',
    sequential: true,
    handler({ dir }, bundle) {
      if (!TO || !dir) return
      const to = resolve(TO)
      mkdirSync(join(to, 'assets'), { recursive: true })
      for (const file of Object.values(bundle)) {
        // A few lines that the bundler wrote itself have no map.
        if (file.type !== 'chunk' || !file.map) continue
        const [name, map] = [file.fileName, `${file.fileName}.map`]
        renameSync(join(dir, map), join(to, map))
        // Sentry finds a map by this number, which the app counts from the file's name in the same way.
        const id = debugId(name.replace('assets/', ''))
        const content = JSON.parse(readFileSync(join(to, map), 'utf8'))
        writeFileSync(join(to, map), JSON.stringify({ ...content, debug_id: id, debugId: id }))
        const code = readFileSync(join(dir, name), 'utf8')
        writeFileSync(
          join(to, name),
          `${code.trimEnd()}\n//# debugId=${id}\n//# sourceMappingURL=${map.replace('assets/', '')}\n`,
        )
      }
      const left = readdirSync(join(dir, 'assets')).filter((name) => name.endsWith('.map'))
      if (left.length > 0) throw new Error(`Source maps would be in the app: ${left}`)
    },
  },
})
