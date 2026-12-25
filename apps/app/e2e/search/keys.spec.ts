import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { habitId, restart, settled } from '../habits/open'
import { expect, go, setPin, test } from '../journal/open'

const habit = { id: habitId(1), name: 'Read', area: 'education' }

const dialog = (page: Page, name: string) => page.getByRole('dialog', { name })
const list = (page: Page) => dialog(page, 'Keyboard shortcuts')
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })
const SCREENS = [
  'Today',
  'Goals',
  'Habits',
  'Routines',
  'Calendar',
  'Journal',
  'Progress',
  'Settings',
]

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, 'keys are for a computer')
})

/** Until a closed sheet has left the history, a page that is opened is refused. */
const left = (page: Page) => page.waitForFunction(() => !history.state?.goalwrenSheets)

/** The screen is there, and can be typed at. */
async function on(page: Page, name: string) {
  await expect(page).toHaveTitle(new RegExp(`${name}|Goalwren`))
  await expect(page.locator('[data-waiting]')).toHaveCount(0)
}

test('1 to 8 open the places of the sidebar, and T goes to Today', async ({ page, openApp }) => {
  await openApp(page, [habit])
  const nav = page.getByRole('navigation', { name: 'Main' })
  // Backwards, so that the first press already goes somewhere.
  for (const [index, name] of [...SCREENS.entries()].reverse()) {
    await page.keyboard.press(String(index + 1))
    await expect(nav.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    await on(page, name)
  }
  await expect(nav.getByRole('link', { name: 'Goals' })).toHaveAttribute('title', 'Goals (2)')
  await page.keyboard.press('2')
  await expect(title(page, 'Goals')).toBeVisible()
  await page.keyboard.press('t')
  await expect(page).toHaveURL(/\/$/)
  await page.keyboard.press('9')
  await expect(page).toHaveURL(/\/$/)
})

test('N adds a task over the screen it was pressed on, without a connection', async ({
  page,
  openApp,
  server,
}) => {
  await openApp(page, [habit])
  server.down = true
  for (const place of ['Habits', 'Progress', 'Today']) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: place }).click()
    await on(page, place)
    const address = page.url()
    await page.keyboard.press('n')
    const sheet = dialog(page, 'Add a task')
    await expect(sheet.getByRole('textbox', { name: 'Name' })).toBeFocused()
    await expect(sheet.getByRole('textbox', { name: 'Name' })).toHaveValue('')
    expect(page.url()).toBe(address)
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
  }
  await page.keyboard.press('n')
  await dialog(page, 'Add a task').getByRole('textbox', { name: 'Name' }).fill('Buy bread')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('checkbox', { name: 'Buy bread' })).toHaveCount(0)
})

test('single keys do nothing while typing, over a sheet, or with a key held', async ({
  page,
  openApp,
}) => {
  await openApp(page, [habit], '/goals/tasks')
  const field = page.getByRole('textbox', { name: 'Add a task' })
  await field.click()
  await page.keyboard.type('nt2?')
  await expect(field).toHaveValue('nt2?')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/goals\/tasks$/)

  await page.keyboard.press('ControlOrMeta+k')
  const combobox = page.getByRole('combobox', { name: 'Search' })
  await expect(combobox).toBeFocused()
  await page.keyboard.type('n2')
  await expect(combobox).toHaveValue('n2')
  await page.keyboard.press('Escape')
  await expect(field).toBeFocused()
  await field.blur()

  await page.keyboard.press('?')
  await expect(list(page)).toBeVisible()
  await page.keyboard.press('n')
  await page.keyboard.press('2')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(page).toHaveURL(/\/goals\/tasks$/)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  for (const held of ['Control+n', 'Alt+n', 'Meta+n', 'Control+2', 'Alt+t']) {
    await page.keyboard.press(held)
  }
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/goals\/tasks$/)

  // A key that is held down counts once.
  await page.keyboard.down('2')
  await expect(title(page, 'Goals')).toBeVisible()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Habits' }).click()
  await on(page, 'Habits')
  await page.keyboard.down('2')
  await page.keyboard.up('2')
  await expect(page).toHaveURL(/\/habits$/)
})

test('Ctrl+K opens the search from every screen, and leaves it there', async ({
  page,
  openApp,
}) => {
  await openApp(page, [habit])
  for (const path of ['/goals', `/habits/${habit.id}`, '/journal', '/settings/about', '/news']) {
    await left(page)
    await go(page, path)
    const address = page.url()
    await page.keyboard.press('ControlOrMeta+k')
    await expect(page.getByRole('combobox', { name: 'Search' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(page.url()).toBe(address)
  }
  await page.keyboard.press('ControlOrMeta+k')
  await expect(dialog(page, 'Search')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/news$/)
})

test('single keys do nothing in the editor, where Ctrl+K still searches', async ({
  page,
  openApp,
}) => {
  await openApp(page, [habit])
  await go(page, '/journal/new')
  const text = page.getByRole('textbox', { name: 'Text', exact: true })
  await text.click()
  await page.keyboard.type('nt2?')
  await expect(text).toHaveText('nt2?')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('ControlOrMeta+k')
  await expect(page.getByRole('combobox', { name: 'Search' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(text).toBeFocused()
})

test('nothing opens over a menu', async ({ page, openApp, server, me }) => {
  const plan = server.save(me, 'plans', { title: 'Training' })
  await openApp(page, [], `/goals/plans/${plan}`)
  await page.locator('main [aria-haspopup="menu"]').first().click()
  await expect(page.getByRole('menu')).toBeVisible()
  for (const key of ['n', '2', '?', 'ControlOrMeta+k']) await page.keyboard.press(key)
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`${plan}$`))
})

/** Presses each key, then makes sure nothing came of it. */
async function nothing(page: Page) {
  const address = page.url()
  for (const key of ['n', 't', '2', '?']) await page.keyboard.press(key)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(page.url()).toBe(address)
}

test('single keys do nothing while the journal’s PIN is asked', async ({ page, openApp }) => {
  await openApp(page, [habit])
  await setPin(page)
  await go(page, '/journal')
  await restart(page)
  await expect(page.getByRole('button', { name: '1', exact: true })).toBeVisible()
  await nothing(page)
})

test('no key does anything in the welcome', async ({ page, server, me }) => {
  server.save(me, 'profiles', { onboarding_done_at: null }, me.id)
  await page.goto('/')
  await expect(page).toHaveURL(/\/welcome$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('ControlOrMeta+k')
  await nothing(page)
})

test('no key does anything on the sign-in screen', async ({ page, openApp }) => {
  await openApp(page, [habit])
  await page.evaluate(() => localStorage.clear())
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Use email' })).toBeVisible()
  await page.keyboard.press('ControlOrMeta+k')
  await nothing(page)
})

test('? lists the keys, where the single ones can be switched off', async ({ page, openApp }) => {
  await openApp(page, [habit])
  await page.keyboard.press('?')
  await expect(list(page)).toBeVisible()
  await expect(list(page).getByRole('term')).toHaveText([
    'Search',
    'Add a task',
    'Today',
    'Open a place in the menu',
    'This list',
  ])
  await list(page).getByRole('switch', { name: 'Keyboard shortcuts' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await restart(page)
  for (const key of ['n', '?', '2']) await page.keyboard.press(key)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('link', { name: 'Goals' })).not.toHaveAttribute('title')
  // Ctrl+K stays, and Settings still leads to the list.
  await page.keyboard.press('ControlOrMeta+k')
  await page.getByRole('combobox', { name: 'Search' }).fill('shortcuts')
  await expect(page.getByRole('option')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await left(page)
  await go(page, '/settings/about')
  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click()
  await list(page).getByRole('switch', { name: 'Keyboard shortcuts' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('2')
  await expect(title(page, 'Goals')).toBeVisible()
})

for (const theme of ['light', 'dark'] as const) {
  test(`the list of keys has no accessibility problems, ${theme}`, async ({ page, openApp }) => {
    await page.emulateMedia({ colorScheme: theme })
    await openApp(page, [habit])
    await page.keyboard.press('?')
    await expect(list(page)).toBeVisible()
    await settled(page)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id }) => id)).toEqual([])
  })
}

test('the search and the list fit with very large text', async ({ page, openApp }) => {
  await page.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '200%'
    })
  })
  await openApp(page, [habit])
  const fits = async (name: string) => {
    const box = await dialog(page, name).evaluate((node) => ({
      wide: node.scrollWidth <= node.clientWidth,
      right: node.getBoundingClientRect().right <= innerWidth,
      bottom: node.getBoundingClientRect().bottom <= innerHeight,
    }))
    expect(box).toEqual({ wide: true, right: true, bottom: true })
  }
  await page.keyboard.press('ControlOrMeta+k')
  await expect(page.getByRole('option').first()).toBeVisible()
  await settled(page)
  await fits('Search')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('?')
  await expect(list(page)).toBeVisible()
  await settled(page)
  await fits('Keyboard shortcuts')
})

test('a letter typed before the search is there does nothing else', async ({ page, openApp }) => {
  await openApp(page)
  await page.evaluate(() => {
    const press = (key: string, ctrlKey = false) =>
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key, ctrlKey, bubbles: true, cancelable: true }),
      )
    press('k', true)
    press('n')
  })
  await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible()
  await settled(page)
  await expect(page.getByRole('dialog', { name: 'Add a task' })).toHaveCount(0)
})
