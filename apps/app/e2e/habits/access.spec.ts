import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, habitId, onToday, openForm, settled, test } from './open'

const id = habitId(1)
const habits = [
  { id, name: 'Read 20 minutes', area: 'mental', times: ['17:00'], age: 40, done: [1, 2, 5] },
  { id: habitId(2), name: 'Drink water', area: 'health', target: 8, unit: 'glasses', done: [1] },
  {
    id: habitId(3),
    name: 'Update the shop page and answer every customer message',
    area: 'business',
    times: ['06:00', '18:30'],
    done: [0, 1, 2],
  },
  { id: habitId(4), name: 'Pray', schedule: { type: 'weekly', timesPerPeriod: 3 }, done: [0] },
]
const SCREENS = ['/', '/habits', `/habits/${id}`]
const PARTS = ['How often', 'Time', 'Goal amount', 'Belongs to', 'Life area']

async function visit(page: Page, path: string) {
  await page.goto(path)
  const name = page.getByRole('main').getByText('Read 20 minutes').filter({ visible: true })
  await expect(name.last()).toBeVisible()
  await settled(page)
}

async function openEverything(page: Page) {
  const sheet = await openForm(page)
  for (const part of PARTS) {
    await sheet.getByRole('button', { name: new RegExp(`^${part}`) }).click()
  }
  await sheet.getByRole('radio', { name: 'Chosen days' }).check()
  await sheet.getByRole('button', { name: 'Add a time' }).click()
  await sheet.getByRole('radio', { name: 'New area' }).check()
  await settled(page)
}

async function problems(page: Page) {
  // Colours are measured once nothing is fading any more.
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems in the ${theme} theme`, async ({ page, openApp }) => {
    await page.emulateMedia({ colorScheme: theme })
    await openApp(page)
    expect(await problems(page)).toEqual([])
    await openApp(page, habits)
    for (const path of SCREENS) {
      await visit(page, path)
      expect(await problems(page)).toEqual([])
    }
    await visit(page, '/')
    await page.getByRole('button', { name: /^Show as/ }).click()
    expect(await problems(page)).toEqual([])
    await openEverything(page)
    expect(await problems(page)).toEqual([])
  })
}

/** What sticks out of a 320px screen. */
const spills = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main *, [role=dialog] *')]
      .filter((node) => {
        const box = node.getBoundingClientRect()
        const hidden = node.closest('.sr-only, .item-more, svg')
        return !hidden && box.width > 0 && (box.right > 320.5 || box.left < -0.5)
      })
      .map((node) => `${node.tagName} ${node.className} ${node.textContent?.slice(0, 40)}`),
  )

for (const size of ['100%', '200%']) {
  test(`fits a small phone with text at ${size}`, async ({ page, openApp, isMobile }) => {
    test.skip(!isMobile, 'phones only')
    await page.setViewportSize({ width: 320, height: 640 })
    await page.addInitScript((fontSize) => {
      addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = fontSize
      })
    }, size)
    await openApp(page, habits)
    for (const path of SCREENS) {
      await visit(page, path)
      expect(await spills(page)).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    }
    await visit(page, '/')
    // Large text turns tiles into rows.
    const other = size === '200%' ? 'Show as tiles' : 'Show as rows'
    await expect(page.getByRole('button', { name: other })).toBeVisible()
    await openEverything(page)
    expect(await spills(page)).toEqual([])
  })
}

test('everything you can tap is at least 44px', async ({ page, openApp, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await page.setViewportSize({ width: 390, height: 844 })
  await openApp(page, habits)
  for (const path of SCREENS) {
    await visit(page, path)
    const small = await page
      .getByRole('main')
      .locator('button:not(.item-more), a, input')
      .evaluateAll((nodes) =>
        nodes
          .map((node) => ({ name: node.textContent, box: node.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
          .map(({ name, box }) => `${name} ${box.width}x${box.height}`),
      )
    expect(small).toEqual([])
  }
})

test('a day can be done with the keyboard alone', async ({ page, openApp }) => {
  await openApp(page, habits.slice(0, 2))
  const keys = page.keyboard
  const read = onToday(page, 'Read 20 minutes')
  const water = onToday(page, 'Drink water')
  await read.focus()
  await keys.press('Space')
  await expect(read).toHaveAttribute('aria-pressed', 'true')
  await expect(read).toBeFocused()

  await keys.press('Tab')
  await expect(page.getByRole('button', { name: 'Open Read 20 minutes' })).toBeFocused()
  await keys.press('Tab')
  await keys.press('Enter')
  await expect(water).toContainText('1 of 8 glasses')
  await keys.press('Tab')
  await keys.press('Enter')
  const sheet = page.getByRole('dialog', { name: 'Drink water' })
  await expect(sheet.getByRole('textbox')).toBeFocused()
  await keys.type('6')
  await keys.press('Enter')
  await expect(sheet).toHaveCount(0)
  await expect(water).toContainText('6 of 8 glasses')
  await expect(page.getByRole('button', { name: 'Type an amount: Drink water' })).toBeFocused()

  await keys.press('Shift+Tab')
  await keys.press('Shift+Tab')
  await keys.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Read 20 minutes' })).toBeVisible()
  const monday = page.getByRole('button', { name: 'Monday 21 December' })
  await monday.focus()
  await keys.press('Space')
  await expect(monday).toHaveAttribute('aria-pressed', 'false')
  await expect(monday).toBeFocused()
})

test('with reduced motion nothing moves', async ({ page, openApp }) => {
  const moving = () => page.evaluate(() => document.getAnimations().length)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openApp(page, habits)
  await onToday(page, 'Read 20 minutes').click()
  expect(await moving()).toBe(0)
  await openForm(page)
  expect(await moving()).toBe(0)
})
