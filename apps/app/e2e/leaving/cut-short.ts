import type { Browser, Locator, Page } from '@playwright/test'
import { FakeSupabase } from '../fake-supabase'
import { plant } from '../journal/open'
import { expect, signIn, welcomed } from '../signed-in'

const SECRET = 'The secret garden'

declare global {
  interface Window {
    /** The app ends after this many steps that leave something behind, counted from the note that it is signing out. */
    endAfter?: number
    leaves?: true
    /** The journal was on the screen, if only for a moment. */
    seen?: true
  }
}

type Begin = {
  browser: Browser
  /** Before each start of the app. */
  prepare?: (page: Page) => Promise<unknown>
  /** Once Settings, Account is open, up to the last tap. Gives the button for that one. */
  upTo?: (page: Page, server: FakeSupabase) => Promise<Locator>
}

const signOutButton = async (page: Page) =>
  page.getByRole('button', { name: 'Sign out', exact: true })

/** Everything that stays behind when the app ends: small notes, the database, and what is told to a server. */
function endsAfterSteps() {
  const step = ([key]: unknown[]) => {
    // What the app does by itself before that would use up steps.
    if (key === 'goalwren.signing-out') window.leaves = true
    if (window.endAfter === undefined || !window.leaves || window.endAfter-- > 0) return
    const begun =
      localStorage.getItem('goalwren.signing-out') !== null ||
      localStorage.getItem('goalwren.account') === null
    console.log(`The app ends here, ${begun ? 'signing out' : 'as it was'}`)
    // Nothing runs any more, as when the phone takes the app away. The test then closes what is left.
    for (;;);
  }
  const before = (owner: object, name: string, counts = (_: unknown[]) => true) => {
    const real = (owner as Record<string, (...given: unknown[]) => unknown>)[name]
    Object.assign(owner, {
      [name](this: unknown, ...given: unknown[]) {
        if (counts(given)) step(given)
        return real?.apply(this, given)
      },
    })
  }
  before(Storage.prototype, 'setItem')
  before(Storage.prototype, 'removeItem')
  before(IDBFactory.prototype, 'deleteDatabase')
  before(IDBDatabase.prototype, 'transaction', ([, mode]) => mode === 'readwrite')
  before(window, 'fetch')
}

function watchForJournal(secret: string) {
  new MutationObserver(() => {
    if (document.body?.textContent?.includes(secret)) window.seen = true
  }).observe(document, { childList: true, subtree: true, characterData: true })
}

const left = (page: Page) =>
  page.evaluate(async () => ({
    notes: Object.keys(localStorage).filter((key) => /account|session|lock|signing-out/.test(key)),
    databases: (await indexedDB.databases()).flatMap(({ name }) =>
      name?.startsWith('goalwren-') && name !== 'goalwren-push' ? [name] : [],
    ),
  }))

/**
 * Signs out again and again, and ends the app one step later each time. Then it is opened on the journal. If signing out
 * had begun, it must be signed out with nothing left, and otherwise still locked. Gives how often each of the two happened.
 */
export async function endAfterEachStep({ browser, prepare, upTo = signOutButton }: Begin) {
  const times = { signedOut: 0, locked: 0 }
  for (let steps = 0; ; steps++) {
    const context = await browser.newContext()
    const server = new FakeSupabase()
    const me = server.auth.addUser('me@example.com', 'secret words')
    welcomed(server, me)
    plant(server, me)([{ title: SECRET, text: 'Roses' }])
    const open = async () => {
      const page = await context.newPage()
      await server.serve(page)
      await prepare?.(page)
      return page
    }

    const page = await open()
    await page.addInitScript(endsAfterSteps)
    await signIn(page, server, me)
    // A lock as Settings leaves it. Which PIN it is makes no difference here.
    await page.evaluate((id) => {
      const key = `goalwren.journal-lock.${id}`
      const lock = { salt: '00', hash: '00', rounds: 1, digits: 4, after: 1, fingerprint: false }
      localStorage.setItem(key, JSON.stringify({ ...lock, wrong: 0, waitLeft: 0 }))
      localStorage.setItem(`${key}.on`, 'yes')
    }, me.id)
    await page.goto('/settings/account')
    await expect(page.getByText('Nothing', { exact: true })).toBeVisible()
    const button = await upTo(page, server)
    const system = await context.newCDPSession(page)
    const ended = page.waitForEvent('console', (message) => /ends here/.test(message.text()))
    await expect(button).toBeVisible()
    await page.evaluate((steps) => {
      window.endAfter = steps
    }, steps)
    // The answer to a tap may never come.
    void button.click().catch(() => {})
    const whole = page.getByRole('button', { name: 'Use email' }).waitFor()
    const end = await Promise.race([ended.then((message) => message.text()), whole])
    void ended.catch(() => {})
    void whole.catch(() => {})
    // Its process goes at once, with everything that still waited in it.
    const crashed = page.waitForEvent('crash')
    void system.send('Page.crash').catch(() => {})
    await crashed
    await page.close()

    const again = await open()
    await again.addInitScript(watchForJournal, SECRET)
    await again.goto('/journal')
    const pin = again.getByRole('heading', { name: 'Enter your PIN' })
    const out = again.getByRole('button', { name: 'Use email' })
    // Before it shows anything it may wait three seconds each for the server and for push.
    await expect(pin.or(out), `after ${steps} steps`).toBeVisible({ timeout: 15_000 })
    expect(await again.evaluate(() => window.seen), `after ${steps} steps`).toBeUndefined()
    const wasLeft = !end || /signing out/.test(end)
    if (wasLeft) {
      await expect(out, `after ${steps} steps`).toBeVisible()
      expect(await left(again), `after ${steps} steps`).toEqual({ notes: [], databases: [] })
    } else await expect(pin).toBeVisible()
    times[wasLeft ? 'signedOut' : 'locked']++
    await context.close()
    if (!end) return times
  }
}
