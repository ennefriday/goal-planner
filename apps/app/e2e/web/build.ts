import { join } from 'node:path'
import { build } from 'vite'

const app = join(import.meta.dirname, '../..')
/** The web version as it is, and as if the next one was out. */
export const FOLDERS = { now: join(app, 'dist-web'), next: join(app, 'dist-web-next') }
export const NEXT = '9.9.9'

export default async function buildBoth() {
  const web = { root: app, mode: 'web', logLevel: 'error' } as const
  await build({ ...web, build: { outDir: FOLDERS.now, emptyOutDir: true } })
  await build({
    ...web,
    define: { __APP_VERSION__: JSON.stringify(NEXT) },
    build: { outDir: FOLDERS.next, emptyOutDir: true },
  })
}
