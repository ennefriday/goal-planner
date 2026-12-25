const HOUR = 60 * 60_000

/**
 * Lets the web version open without a connection. A new version is fetched in the background, and used the next time the
 * app opens (see web/worker).
 */
export function startWebVersion() {
  if (!('serviceWorker' in navigator)) return
  // After the page itself, so that the first visit isn't slowed down by keeping everything else.
  if (document.readyState === 'complete') void register()
  else addEventListener('load', register, { once: true })
}

async function register() {
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      updateViaCache: 'none',
    })
    // A phone keeps an app open for days. A browser itself only looks for a new version when a page is opened.
    let looked = Date.now()
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - looked < HOUR) return
      looked = Date.now()
      registration.update().catch(() => {}) // no connection
    })
  } catch (error) {
    console.warn('Offline', error)
  }
}
