import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { screenIsHere } from '../settings/open'
import { signIn, welcomed } from '../signed-in'
import { ANDROID_APP } from './build'
import { AGENTS, fromHomeScreen } from './phones'
import { expect, test } from './site'

const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })
const steps = (page: Page) => page.getByRole('listitem')
const PUT = 'Put Goalwren on your home screen'
const here = (page: Page) => page.getByRole('button', { name: 'Use it here' })

test.describe('on an iPhone', () => {
  test.use({ userAgent: AGENTS.safari })

  test('Safari shows how before signing in, and "Use it here" is asked once', async ({ page }) => {
    await page.goto('/goals')
    await expect(title(page, PUT)).toBeVisible()
    await expect(steps(page)).toHaveText([
      /^Tap the three dots then Share/,
      /^Choose Add to Home Screen/,
      /^Tap Add/,
    ])
    await here(page).click()
    await expect(page.getByRole('button', { name: 'Use email' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('button', { name: 'Use email' })).toBeVisible()
  })

  test('from the home screen it goes straight in', async ({ page }) => {
    await fromHomeScreen(page)
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Use email' })).toBeVisible()
  })

  test('someone who is signed in here is not asked', async ({ page, server }) => {
    const me = server.auth.addUser('me@example.com', 'secret words')
    welcomed(server, me)
    await signIn(page, server, me)
    await page.goto('/')
    await screenIsHere(page)
    await expect(title(page, 'Today')).toBeVisible()
  })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`can be read by everyone, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 1000 })
        await page.goto('/')
        await expect(title(page, PUT)).toBeVisible()
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect(violations).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      }
    })
  }
})

test.describe('on an older iPhone', () => {
  test.use({ userAgent: AGENTS.olderSafari })
  test('Share is not behind the dots', async ({ page }) => {
    await page.goto('/')
    await expect(steps(page).first()).toHaveText(/^Tap Share/)
  })
})

test.describe('on an iPhone in another browser', () => {
  test.use({ userAgent: AGENTS.chrome, permissions: ['clipboard-read', 'clipboard-write'] })
  test('the way is through Safari, with the address to take along', async ({ page, site }) => {
    await page.goto('/')
    await expect(title(page, PUT)).toBeVisible()
    await page.getByRole('button', { name: 'Copy the address' }).click()
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(site.url)
    await here(page).click()
    await expect(page.getByRole('button', { name: 'Use email' })).toBeVisible()
  })
})

test.describe('on an Android phone', () => {
  test.use({ userAgent: AGENTS.android })
  test('the app comes first, once it can be downloaded', async ({ page, site }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Use email' })).toBeVisible()
    await page.evaluate(async () => {
      for (const each of await navigator.serviceWorker.getRegistrations()) await each.unregister()
    })
    site.version = 'next'
    await page.goto('/')
    await expect(title(page, 'Get the Android app')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Get the app' })).toHaveAttribute(
      'href',
      ANDROID_APP,
    )
    await here(page).click()
    await expect(page.getByRole('button', { name: 'Use email' })).toBeVisible()
  })
})

test.describe('on a computer', () => {
  test.use({ userAgent: AGENTS.computer })
  test('goes straight in', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Use email' })).toBeVisible()
  })
})

test('an iPhone finds an icon and an opening screen of its size', async ({ page, site }) => {
  await page.goto('/')
  const hrefs = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLLinkElement>(
        'link[rel^="apple-touch"], link[rel="manifest"]',
      ),
    ].map(({ href }) => href),
  )
  // Twelve sizes in two themes, the icon and the manifest.
  expect(hrefs).toHaveLength(26)
  const manifest = await (await fetch(`${site.url}/manifest.webmanifest`)).json()
  const icons = manifest.icons.map(({ src }: { src: string }) => site.url + src)
  for (const url of [...hrefs, ...icons]) {
    expect((await fetch(url)).headers.get('content-type'), url).toMatch(/^(image\/png|.*manifest)/)
  }
})

test('an iPhone that is too old says so and does not stay empty', async ({ page }) => {
  // Before iOS 16.4 this pattern is an error, and a part of the app like it stops all of it.
  await page.addInitScript(() => {
    const Real = RegExp
    window.RegExp = new Proxy(Real, {
      construct(target, args: [string]) {
        if (args[0].startsWith('(?<=')) throw new SyntaxError('Invalid regular expression')
        return new target(...args)
      },
    })
  })
  await page.route(/assets\/index-.*\.js/, (route) => route.abort())
  await page.goto('/')
  await expect(page.getByText('Goalwren needs a newer browser.')).toBeVisible()
})
