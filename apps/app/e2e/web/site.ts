import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, signedOutTest } from '../signed-in'
import { FOLDERS, SERVER } from './build'

const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
}

/** The rules of `_headers`, as Cloudflare reads them: the later ones win. */
function headersFor(path: string): Record<string, string> {
  const headers: Record<string, string> = {}
  let applies = false
  for (const line of readFileSync(join(FOLDERS.now, '_headers'), 'utf8').split('\n')) {
    if (line.startsWith('/')) applies = path.startsWith(line.replace('*', ''))
    const [, name, value] = /^ {2}([\w-]+): (.*)$/.exec(line) ?? []
    // Only for https, and this is http.
    if (applies && name && value && name !== 'Strict-Transport-Security') {
      headers[name] = value.replace(/\w+\.supabase\.co/g, SERVER)
    }
  }
  return headers
}

/** Cloudflare, with the web version on it. */
export interface Site {
  url: string
  version: keyof typeof FOLDERS
  /** Nobody can reach it. */
  down: boolean
  /** The connection goes right after this file. */
  cutAfter?: string
  /** False while the service worker isn't there yet. */
  hasWorker: boolean
  /** The files it was asked for. */
  asked: string[]
}

async function open(): Promise<{ site: Site; close: () => void }> {
  const site: Site = { url: '', version: 'now', down: false, hasWorker: true, asked: [] }
  const server = createServer((request, response) => {
    if (site.down) return void request.socket.destroy()
    const { pathname } = new URL(request.url ?? '/', 'http://site')
    site.asked.push(pathname)
    if (pathname === '/sw.js' && !site.hasWorker) return void response.writeHead(404).end()
    if (pathname === site.cutAfter) site.down = true
    const wanted = join(FOLDERS[site.version], pathname)
    const file =
      extname(pathname) && existsSync(wanted) ? wanted : join(FOLDERS[site.version], 'index.html')
    response.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'text/plain; charset=utf-8',
      ...headersFor(pathname),
    })
    response.end(readFileSync(file))
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  site.url = `http://localhost:${(server.address() as AddressInfo).port}`
  const close = () => {
    server.close()
    server.closeAllConnections()
  }
  return { site, close }
}

/**
 * Radix locks the page behind a sheet with a style tag. Without that one the page still can't be moved by a finger or a
 * wheel, because Radix also stops those itself.
 */
const SCROLL_LOCK = 'sha256-nzTgYzXYDNe6BAHiiI7NNlfK8n/auuOAhh2t92YvuXo='

/** Each test has the web version at an address of its own, so what a browser keeps there is its own too. */
export const test = signedOutTest.extend<{ site: Site; blocked: string[] }>({
  site: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the names from here
    async ({}, use) => {
      const { site, close } = await open()
      await use(site)
      close()
    },
    { scope: 'test' },
  ],
  baseURL: async ({ site }, use) => use(site.url),
  // Nothing in the app may ask for more than the security policy allows. The browser would drop it silently.
  blocked: [
    async ({ context }, use) => {
      const blocked: string[] = []
      context.on('console', (message) => {
        const text = message.text()
        // WebKit names no hash.
        const isLock = text.includes(SCROLL_LOCK) || /apply a stylesheet/.test(text)
        if (/Content Security Policy/i.test(text) && !isLock) blocked.push(text)
      })
      await use(blocked)
      expect(blocked).toEqual([])
    },
    { auto: true },
  ],
})
export { expect }

/** Waits until everything is on the device, for opening without a connection. */
export const isKept = (page: Page) =>
  page.evaluate(async () => void (await navigator.serviceWorker.ready))
