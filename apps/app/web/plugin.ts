/** What only the web version has: its own files in `static`, the tags in the page, and the service worker. */
import { createHash } from 'node:crypto'
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build, type HtmlTagDescriptor, type Plugin, type Rolldown } from 'vite'
import { OUR_CRASH_REPORTS } from '../../../packages/platform/src/known.ts'
import { webPolicy } from '../policy.ts'
import { START_SCREENS, THEMES } from './screens.ts'

const here = import.meta.dirname
/** Not for the app to keep: what is about the hosting, and what an iPhone keeps by itself. */
const NOT_KEPT = /^(_headers|robots\.txt|sw\.js|start\/|windows\/)/

const meta = (name: string, content: string): HtmlTagDescriptor => ({
  tag: 'meta',
  attrs: { name, content },
  injectTo: 'head',
})
const link = (attrs: Record<string, string>): HtmlTagDescriptor => ({
  tag: 'link',
  attrs,
  injectTo: 'head',
})

const tags = (): HtmlTagDescriptor[] => [
  meta('description', 'Set your goals. Keep the habits that get you there.'),
  { tag: 'script', attrs: { src: '/old.js', defer: true }, injectTo: 'head' },
  link({ rel: 'manifest', href: '/manifest.webmanifest' }),
  link({ rel: 'apple-touch-icon', href: '/icons/180.png' }),
  meta('mobile-web-app-capable', 'yes'),
  // iPhones show the opening screens below only with this older name.
  meta('apple-mobile-web-app-capable', 'yes'),
  meta('apple-mobile-web-app-title', 'Goalwren'),
  meta('apple-mobile-web-app-status-bar-style', 'default'),
  // Safari would turn numbers and dates that someone wrote into links.
  meta('format-detection', 'telephone=no, date=no, address=no, email=no'),
  ...START_SCREENS.flatMap(({ width, height, scale }) =>
    THEMES.map(({ theme }) =>
      link({
        rel: 'apple-touch-startup-image',
        href: `/start/${width}x${height}@${scale}-${theme}.png`,
        media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (prefers-color-scheme: ${theme})`,
      }),
    ),
  ),
]

/** Every file the app needs, as the address it is asked for by. */
const filesIn = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))
    .filter((name) => !NOT_KEPT.test(name))
    .sort()

/** One file without imports, so that every browser takes it. */
async function serviceWorker(define: Record<string, string>): Promise<string> {
  const built = (await build({
    configFile: false,
    logLevel: 'warn',
    define,
    build: {
      write: false,
      lib: { entry: join(here, 'worker/service-worker.ts'), formats: ['iife'], name: 'worker' },
    },
  })) as Rolldown.RolldownOutput[]
  return built[0]?.output[0].code ?? ''
}

export function webVersion(): Plugin {
  let isBuild = false
  return {
    name: 'goalwren-web',
    configResolved: ({ command }) => {
      isBuild = command === 'build'
    },
    transformIndexHtml: tags,
    async writeBundle({ dir }, bundle) {
      if (!isBuild || !dir) return
      cpSync(join(here, 'static'), dir, { recursive: true })
      const headers = readFileSync(join(dir, '_headers'), 'utf8')
      writeFileSync(
        join(dir, '_headers'),
        headers.replace('{policy}', webPolicy(process.env.VITE_CRASH_REPORTS ?? OUR_CRASH_REPORTS)),
      )
      const names = filesIn(dir)
      const version = createHash('sha256')
      for (const name of names) version.update(name).update(readFileSync(join(dir, name)))
      const entry = Object.values(bundle).find((file) => file.type === 'chunk' && file.isEntry)
      const code = await serviceWorker({
        __FILES__: JSON.stringify(names.map((name) => `/${name === 'index.html' ? '' : name}`)),
        __VERSION__: JSON.stringify(version.digest('hex').slice(0, 12)),
        __ENTRY__: JSON.stringify(entry?.fileName),
      })
      writeFileSync(join(dir, 'sw.js'), code)
    },
  }
}
