declare const __FILES__: string[]
declare const __VERSION__: string
/** The script that index.html of this version loads. */
declare const __ENTRY__: string

const PREFIX = 'goalwren-'
const SCREENS = '/'
/** Remembers which version the open pages have. Its address is only a key. */
const IN_USE = { cache: 'in-use', key: '/version' }

const cacheOf = (version: string) => caches.open(PREFIX + version)
const find = (cache: Cache, path: string) => cache.match(path, { ignoreVary: true })

export function keepFiles(self: ServiceWorkerGlobalScope) {
  self.addEventListener('install', (event) => {
    event.waitUntil(fetchVersion().then(() => self.skipWaiting()))
  })
  self.addEventListener('activate', (event) => {
    event.waitUntil(
      inUse()
        .then(setInUse)
        .then(() => self.clients.claim()),
    )
  })

  self.addEventListener('fetch', (event) => {
    const { request } = event
    const { origin, pathname } = new URL(request.url)
    if (request.method !== 'GET' || origin !== self.location.origin) return
    // Every address of the app is the same page. One with a dot, such as an installer, is a file.
    if (request.mode === 'navigate' && !/\.\w+$/.test(pathname)) event.respondWith(screen(event))
    else if (__FILES__.includes(pathname) || pathname.startsWith('/assets/')) {
      event.respondWith(file(request, pathname))
    }
  })

  /** The page, in the version of the pages that are open, or in the newest when this is the only one. */
  async function screen(event: FetchEvent): Promise<Response> {
    const version = (await isAlone(event)) ? await takeNewest() : await inUse()
    return (await find(await cacheOf(version), SCREENS)) ?? fetch(event.request)
  }

  async function isAlone({ request, resultingClientId }: FetchEvent): Promise<boolean> {
    // Not every browser says so. Without it the version stays until the app is closed.
    const isReload = (request as { isReloadNavigation?: boolean }).isReloadNavigation
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const others = pages.filter(({ id }) => id !== resultingClientId)
    // While a page reloads, it is still there itself.
    return others.length <= (isReload ? 1 : 0)
  }
}

/** Gets every file of this version. Cut off halfway, it goes on from there the next time. */
async function fetchVersion(): Promise<void> {
  const cache = await cacheOf(__VERSION__)
  const get = async (path: string) => {
    // The same name in another version is the same file.
    const known = path.startsWith('/assets/') && (await caches.match(path, { ignoreVary: true }))
    const answer = known || (await fetchFile(path))
    if (path === SCREENS && !(await answer.clone().text()).includes(__ENTRY__)) {
      throw new Error('There is a newer version by now')
    }
    await cache.put(path, answer)
  }
  await Promise.all(__FILES__.filter((path) => path !== SCREENS).map(get))
  // Last, because with the page the version counts as complete.
  await get(SCREENS)
}

/** A file that is not there is answered with the page, and the browser may even have kept that answer from before. */
async function fetchFile(path: string): Promise<Response> {
  const isAsset = path.startsWith('/assets/')
  for (const cache of [isAsset ? 'default' : 'no-cache', 'reload'] as const) {
    const answer = await fetch(path, { cache })
    const isPage = answer.headers.get('content-type')?.startsWith('text/html') ?? false
    if (answer.ok && !answer.redirected && isPage === (path === SCREENS)) return answer
  }
  throw new Error(`Not there: ${path}`)
}

async function inUse(): Promise<string> {
  const cache = await caches.open(IN_USE.cache)
  return (await cache.match(IN_USE.key))?.text() ?? __VERSION__
}

async function setInUse(version: string): Promise<void> {
  const cache = await caches.open(IN_USE.cache)
  await cache.put(IN_USE.key, new Response(version))
}

/** A worker only runs once its version is complete, so its own is the newest. */
async function takeNewest(): Promise<string> {
  if ((await inUse()) !== __VERSION__) {
    await setInUse(__VERSION__)
    const isOld = (name: string) => name.startsWith(PREFIX) && name !== PREFIX + __VERSION__
    await Promise.all((await caches.keys()).filter(isOld).map((name) => caches.delete(name)))
  }
  return __VERSION__
}

/** Files in `assets` have names of their own in each version. The few others are the same in all of them, or nearly. */
async function file(request: Request, path: string): Promise<Response> {
  const cache = await cacheOf(await inUse())
  return (
    (await find(cache, path)) ?? (await caches.match(path, { ignoreVary: true })) ?? fetch(request)
  )
}
