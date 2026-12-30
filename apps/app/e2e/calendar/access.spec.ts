import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { goTo } from '../signed-in'
import { drag } from './hand'
import { day, expect, FULL, habitId, plantFull, settled, task, test } from './open'

const PLACES = [
  '/calendar',
  '/calendar?on=2026-12-22',
  '/calendar?on=2026-12-25',
  '/calendar?on=2027-02-01',
  '/calendar?view=week',
]
const LONG = 'Write to everyone who came to the opening and thank them for the kindwordsandsupport'
const seed = {
  habits: [...FULL, { id: habitId(9), name: LONG, area: 'education', times: ['07:00'] }],
  plant: (...account: Parameters<typeof plantFull>) => {
    plantFull(...account)
    task(...account, { title: LONG, due: 0, time: '08:00' })
  },
}

async function visit(page: Page, path: string) {
  await page.goto(path)
  await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toBeVisible()
  await expect(page.locator('[data-waiting]')).toHaveCount(0)
  await settled(page)
}

async function problems(page: Page) {
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}

for (const theme of ['light', 'dark'] as const) {
  for (const path of PLACES) {
    test(`no automatic accessibility problems at ${path} in the ${theme} theme`, async ({
      page,
      openCalendar,
      isMobile,
    }) => {
      // Tall enough that nothing is half scrolled away.
      await page.setViewportSize({ width: isMobile ? 390 : 1280, height: 2400 })
      await page.emulateMedia({ colorScheme: theme })
      await openCalendar(page, seed, path)
      // The past days get their shade a moment later, and it fades in. A month ahead has none.
      if (!path.includes('2027')) await expect(page.locator('[data-shade]').first()).toBeVisible()
      const habits = page.getByRole('button', { name: /^\d habits?$/ }).first()
      if (await habits.isVisible()) await habits.click()
      expect(await problems(page)).toEqual([])
    })
  }
}

/** What sticks out of a 320px screen. */
const spills = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main *, [role=dialog] *')]
      .filter((node) => {
        const box = node.getBoundingClientRect()
        const hidden = node.closest('.sr-only, svg, [id^=DndLiveRegion]')
        return !hidden && box.width > 0 && (box.right > 320.5 || box.left < -0.5)
      })
      .map((node) => `${node.tagName} ${node.className} ${node.textContent?.slice(0, 40)}`),
  )

for (const size of ['100%', '200%']) {
  test(`fits a small phone with text at ${size}`, async ({ page, openCalendar, isMobile }) => {
    test.skip(!isMobile, 'phones only')
    await page.setViewportSize({ width: 320, height: 640 })
    await page.addInitScript((fontSize) => {
      addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = fontSize
      })
    }, size)
    await openCalendar(page, seed)
    for (const path of PLACES) {
      await visit(page, path)
      expect(await spills(page)).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    }
  })
}

test('everything you can tap is at least 44px', async ({ page, openCalendar, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await openCalendar(page, seed)
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    for (const path of PLACES) {
      await visit(page, path)
      const small = await page
        .getByRole('main')
        .locator('button, a, input')
        .evaluateAll((nodes) =>
          nodes
            .map((node) => ({ name: node.textContent, box: node.getBoundingClientRect() }))
            // Between two days there are 4px that belong to neither.
            .filter(({ box }) => box.width > 0 && (box.width < 40 || box.height < 44))
            .map(({ name, box }) => `${name} ${box.width}x${box.height}`),
        )
      expect(small).toEqual([])
    }
  }
})

test('the keyboard goes from day to day, also into another month', async ({
  page,
  openCalendar,
}) => {
  await openCalendar(page, seed)
  const keys = page.keyboard
  await day(page, 'Wednesday 23').focus()
  await keys.press('ArrowRight')
  await expect(day(page, 'Thursday 24')).toBeFocused()
  await keys.press('ArrowDown')
  await keys.press('ArrowDown')
  await expect(day(page, 'Thursday 7')).toBeFocused()
  await expect(page.getByRole('heading', { level: 2, name: 'Thursday 7 January' })).toBeVisible()
  await keys.press('PageUp')
  await expect(day(page, 'Wednesday 23')).toBeFocused()
  await keys.press('Home')
  await expect(day(page, 'Monday 21')).toBeFocused()
  await expect(day(page, 'Monday 21')).toHaveAttribute('aria-pressed', 'true')
  // One stop for all the days, then on to the list.
  await keys.press('Tab')
  expect(await page.evaluate(() => document.activeElement?.closest('table'))).toBeNull()
})

test('with reduced motion nothing moves', async ({ page, openCalendar, isMobile }) => {
  const moving = () => page.evaluate(() => document.getAnimations().length)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openCalendar(page, seed)
  await day(page, 'Friday 25').click()
  expect(await moving()).toBe(0)
  await page.getByRole('button', { name: 'Next month' }).click()
  expect(await moving()).toBe(0)
  await page.goto('/calendar')
  await drag(
    page,
    page.getByRole('main').getByRole('button', { name: /^Call the bank/ }),
    day(page, 'Friday 25'),
    { isMobile, over: async () => expect(await moving()).toBe(0) },
  )
  await expect(page.getByText('Moved to Friday')).toBeVisible()
  expect(await moving()).toBe(0)
})

test('says so when the days can’t be read, and tries again', async ({ page, openCalendar }) => {
  await openCalendar(page, seed, '/habits')
  await page.evaluate(() => {
    // Every other error still fails the test.
    window.reportError = () => {}
    const { getAll } = IDBObjectStore.prototype
    IDBObjectStore.prototype.getAll = function (...query) {
      if (this.name === 'milestones') throw new DOMException('Broken', 'UnknownError')
      return getAll.apply(this, query)
    }
    addEventListener('mend', () => {
      IDBObjectStore.prototype.getAll = getAll
    })
  })
  await goTo(page, 'Calendar')
  await expect(page.getByRole('alert')).toContainText('Your calendar couldn’t open')
  await page.evaluate(() => dispatchEvent(new Event('mend')))
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Wednesday 23 December' })).toBeVisible()
})
