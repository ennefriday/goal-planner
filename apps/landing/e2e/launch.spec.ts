import type { Page } from '@playwright/test'
import { LAUNCHED } from './launched'
import { expect, open, test } from './site'

const DEVICES = [
  [
    'Android',
    'Download for Android',
    LAUNCHED.android?.url,
    'Version 1.0.0, 24 MB, 31 January 2027',
  ],
  [
    'Windows',
    'Download for Windows',
    LAUNCHED.windows?.url,
    'Version 1.0.1, 6 MB, 2 February 2027',
  ],
  ['iPhone', 'Open Goalwren', LAUNCHED.webApp, 'app.goalwren.invalid'],
] as const
const choose = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Your device' }).getByRole('button', { name }).click()
const offers = (page: Page) => page.locator('#ways a').filter({ visible: true })

test('before the launch it says so, and there is no button', async ({ page }) => {
  await open(page)
  for (const [name] of DEVICES) {
    await choose(page, name)
    await expect(page.locator('.way.on')).toContainText(`The ${name}`)
    await expect(page.locator('.way.on')).toContainText('opens at launch')
    await expect(offers(page)).toHaveCount(0)
  }
})

test('after it, each device has its button with version, size and date', async ({
  page,
  launched,
}) => {
  await open(page, launched)
  for (const [name, label, url, about] of DEVICES) {
    await choose(page, name)
    await expect(offers(page)).toHaveCount(1)
    await expect(page.getByRole('link', { name: label })).toHaveAttribute('href', url ?? '')
    await expect(page.locator('.way.on')).toContainText(about)
    await expect(page.locator('.way.on')).not.toContainText('opens at launch')
  }
})

test('the warnings that people will meet are there', async ({ page }) => {
  await open(page)
  await choose(page, 'Android')
  await expect(page.getByText('Allow from this source')).toBeVisible()
  await choose(page, 'Windows')
  await expect(page.getByText('Run anyway')).toBeVisible()
})

test('the device is guessed, and the footer can choose another', async ({ page, isMobile }) => {
  await open(page)
  const shown = page.locator('.way.on')
  if (isMobile) await expect(shown).toHaveAttribute('data-device', 'iphone')
  await page
    .getByRole('navigation', { name: 'Footer' })
    .getByRole('link', { name: 'Windows' })
    .click()
  await expect(shown).toHaveAttribute('data-device', 'windows')
  await expect(page.locator('#get')).toBeInViewport()
})

test('there is no contact form without a key', async ({ page }) => {
  await open(page)
  await expect(page.locator('#contact')).toHaveCount(0)
  await page.goto('/privacy')
  await expect(page.getByText('Web3Forms')).toHaveCount(0)
})

test('with a contact form, the privacy page says who receives what', async ({ page, launched }) => {
  await page.goto(`${launched}/privacy`)
  await expect(page.getByText('Web3Forms')).toContainText(
    'your email address, your message and your internet address',
  )
})

test('the privacy page tells of crash reports only while there are some', async ({
  page,
  launched,
}) => {
  await page.goto('/privacy')
  await expect(page.getByText('Sentry')).toHaveCount(0)
  await page.goto(`${launched}/privacy`)
  await expect(page.getByRole('heading', { name: 'If the app crashes' })).toBeVisible()
  await expect(page.getByText('called Sentry')).toContainText('stores it in Germany')
})

test.describe('the contact form', () => {
  const answerWith = async (page: Page, answer: 'taken' | 'refused' | 'lost') => {
    const asked: unknown[] = []
    // Nothing ever reaches the real one: this answers in its place.
    await page.context().route('https://api.web3forms.com/**', async (route) => {
      asked.push(route.request().postDataJSON())
      if (answer === 'lost') return route.abort()
      await new Promise((done) => setTimeout(done, 300))
      const success = answer === 'taken'
      await route.fulfill({
        status: success ? 200 : 400,
        json: { success, message: '' },
        headers: { 'access-control-allow-origin': '*' },
      })
    })
    return asked
  }
  const write = async (page: Page) => {
    await page.getByLabel('Your email').fill('ada@example.com')
    await page.getByLabel('Your message').fill('Does it work on a tablet?')
    await page.getByRole('button', { name: 'Send' }).click()
  }

  test('sends once, says so, and is empty again', async ({ page, launched }) => {
    const asked = await answerWith(page, 'taken')
    await open(page, launched)
    await write(page)
    await expect(page.getByRole('status')).toHaveText('Sending…')
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(page.getByRole('status')).toHaveText('Sent. Thank you, we’ll write back.')
    await expect(page.getByLabel('Your message')).toHaveValue('')
    expect(asked).toEqual([
      {
        access_key: LAUNCHED.formKey,
        subject: 'A message from the Goalwren page',
        from_name: 'Goalwren',
        email: 'ada@example.com',
        message: 'Does it work on a tablet?',
      },
    ])
  })

  for (const answer of ['refused', 'lost'] as const)
    test(`keeps the message when it is ${answer}`, async ({ page, launched }) => {
      await answerWith(page, answer)
      await open(page, launched)
      await write(page)
      await expect(page.getByRole('status')).toContainText('That didn’t go through.')
      await expect(page.getByLabel('Your message')).toHaveValue('Does it work on a tablet?')
    })

  test('sends nothing without a connection', async ({ page, context, launched }) => {
    const asked = await answerWith(page, 'taken')
    await open(page, launched)
    await context.setOffline(true)
    await write(page)
    await expect(page.getByRole('status')).toContainText('You’re offline.')
    await context.setOffline(false)
    expect(asked).toEqual([])
  })

  test('a robot that fills in everything gives itself away', async ({ page, launched }) => {
    const asked = await answerWith(page, 'refused')
    await open(page, launched)
    await expect(page.locator('[name=botcheck]')).toBeHidden()
    await page.locator('[name=botcheck]').evaluate((box: HTMLInputElement) => {
      box.checked = true
    })
    await write(page)
    await expect(page.getByRole('status')).toContainText('didn’t go through')
    expect(asked[0]).toMatchObject({ botcheck: 'on' })
  })
})

test('search engines stay away until there is an address, and then find everything', async ({
  page,
  launched,
}) => {
  await page.goto('/')
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex')
  await expect(page.locator('link[rel=canonical]')).toHaveCount(0)
  expect((await page.request.get('/sitemap.xml')).status()).toBe(404)

  await page.goto(launched)
  await expect(page).toHaveTitle('Goalwren: a goal and habit app that fills in your day')
  await expect(page.locator('meta[name=robots]')).toHaveCount(0)
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${LAUNCHED.site}/`)
  const image = await page.locator('meta[property="og:image"]').getAttribute('content')
  const shared = await page.request.get(String(image).replace(String(LAUNCHED.site), launched))
  expect(shared.headers()['content-type']).toBe('image/jpeg')
  const about = JSON.parse((await page.locator('[type="application/ld+json"]').textContent()) ?? '')
  expect(about).toMatchObject({ '@type': 'SoftwareApplication', softwareVersion: '1.0.0' })
  expect(
    Object.keys(about)
      .filter((key) => key !== 'operatingSystem')
      .join(),
  ).not.toMatch(/rating|review|offers|price/)
  expect(await (await page.request.get(`${launched}/robots.txt`)).text()).toContain('/sitemap.xml')
  expect(await (await page.request.get(`${launched}/sitemap.xml`)).text()).toContain('/privacy')

  await page.goto(`${launched}/nothing/here`)
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex')
})

test('an address that isn’t there leads back', async ({ page }) => {
  const answer = await page.goto('/no/such/page')
  expect(answer?.status()).toBe(404)
  await page.getByRole('link', { name: 'Back to Goalwren' }).click()
  await expect(page.getByLabel('One day I’ll')).toBeVisible()
})

test('the privacy page is one step from the footer', async ({ page }) => {
  await open(page)
  await page.getByRole('link', { name: 'Privacy' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'What we keep, and who can read it',
  )
  await page.getByRole('link', { name: 'Goalwren', exact: true }).click()
  await expect(page.getByLabel('One day I’ll')).toBeVisible()
})
