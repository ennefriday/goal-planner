import { test as base, type Page } from '@playwright/test'
import { FakeSupabase } from './fake-supabase'

type User = ReturnType<FakeSupabase['auth']['addUser']>

/** Leaves the browser as it is after this user signed in. The next `goto` opens the app signed in. */
export async function signIn(page: Page, server: FakeSupabase, user: User): Promise<void> {
  const session = JSON.stringify(server.auth.session(user))
  // Any file of the app will do: the storage belongs to the address, and nothing runs yet.
  await page.goto('/icon.svg')
  await page.evaluate(
    ([account, saved]) => {
      localStorage.setItem('goalwren.account', account)
      localStorage.setItem('goalwren.session', saved)
    },
    [JSON.stringify({ id: user.id, email: user.email }), session] as const,
  )
}

/** The app talks to a server in memory, and nobody is signed in. */
export const signedOutTest = base.extend<{ server: FakeSupabase }>({
  page: async ({ page }, use) => {
    const goBack = page.goBack.bind(page)
    // A sheet that has just opened takes over Back a frame later. A test is faster than that, a person isn't.
    page.goBack = async (options) => {
      await page.evaluate(
        () =>
          new Promise((done) => requestAnimationFrame(() => setTimeout(() => setTimeout(done)))),
      )
      return goBack(options)
    }
    // The app's policy lets no style tag in. A sheet that is made by a script does the same, and goes with the element that
    // stands for it.
    page.addStyleTag = async ({ content = '' } = {}) => {
      const element = await page.evaluateHandle((css) => {
        const sheet = new CSSStyleSheet()
        sheet.replaceSync(css)
        document.adoptedStyleSheets.push(sheet)
        const mark = document.createElement('meta')
        mark.remove = () => {
          Element.prototype.remove.call(mark)
          document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== sheet)
        }
        document.head.append(mark)
        return mark as Element
      }, content)
      return element as Awaited<ReturnType<Page['addStyleTag']>>
    }
    await use(page)
  },
  server: [
    async ({ page }, use) => {
      const server = new FakeSupabase()
      await server.serve(page)
      await use(server)
    },
    { auto: true },
  ],
})

/** An account that is past the welcome. Everyone else without any items is taken to it. */
export const welcomed = (server: FakeSupabase, user: User) =>
  server.save(user, 'profiles', { onboarding_done_at: new Date().toISOString() }, user.id)

/** The same, with `me` signed in before the test starts. */
export const test = signedOutTest.extend<{ me: User }>({
  me: [
    async ({ page, server }, use) => {
      const me = server.auth.addUser('me@example.com', 'secret words')
      welcomed(server, me)
      await signIn(page, server, me)
      await use(me)
    },
    { auto: true },
  ],
})

export { expect } from '@playwright/test'

/** Goes to a screen through the main menu. On a phone some of them are behind "More". */
export async function goTo(page: Page, name: string) {
  const nav = page.getByRole('navigation', { name: 'Main' })
  const link = nav.getByRole('link', { name, exact: true })
  await nav.waitFor()
  if (await link.isVisible()) return link.click()
  await nav.getByRole('button', { name: 'More' }).click()
  await page.getByRole('dialog', { name: 'More' }).getByRole('link', { name, exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
}
