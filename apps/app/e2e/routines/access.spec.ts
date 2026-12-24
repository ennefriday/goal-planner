import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, habitId, press, run, settled, step, test } from './open'

const LONG = 'Answer every customer message and update the shop page before noon'
const habits = [
  { id: habitId(1), name: 'Read 20 minutes', area: 'mental', times: ['17:00'], done: [0] },
  { id: habitId(2), name: 'Drink water', area: 'health', target: 8, unit: 'glasses' },
  { id: habitId(3), name: 'Pray', area: 'spiritual', times: ['06:00', '18:00'] },
]
const routines = [
  {
    name: 'Morning',
    time: '06:30',
    steps: [1, 2, LONG, 3],
    goal: { title: 'Work', area: 'career' },
  },
  { name: 'Evening', steps: ['Tidy up', 'Read'], answers: ['done' as const, 'skipped' as const] },
  {
    name: 'A Sunday reset with a long name that goes on',
    steps: ['Wash'],
    schedule: { type: 'weekdays', weekdays: [0] },
  },
]

async function problems(page: Page) {
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}

/** Every screen and state of the routines, one after another. */
async function everywhere(page: Page, look: (what: string) => Promise<void>) {
  await look('list')
  await press(page, 'Change the order')
  await page.getByRole('button', { name: 'Move Evening', exact: true }).click()
  await look('order')
  await press(page, 'Done with the order')
  await press(page, 'More for Morning')
  await look('menu')
  await press(page, 'Edit')
  const form = page.getByRole('dialog', { name: 'Edit routine' })
  for (const part of ['How often', 'Time', 'Belongs to']) {
    await form.getByRole('button', { name: new RegExp(`^${part}`) }).click()
  }
  await look('form')
  await press(page, 'Choose habits')
  await look('picker')
  await page
    .getByRole('dialog', { name: 'Your habits' })
    .getByRole('button', { name: 'Done' })
    .click()
  await form.getByRole('button', { name: 'Close' }).click()
  await run(page, 'Morning')
  await look('amount')
  await press(page, /^Done/)
  await expect(step(page)).toHaveText(LONG)
  await expect(step(page)).toBeInViewport()
  await look('step')
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Pray')
  await press(page, 'Skip')
  await expect(step(page)).toHaveText('Finished')
  await look('end')
  await press(page, 'Back')
  await look('back')
  await press(page, 'Close')
  await page.getByRole('link', { name: 'Today' }).click()
  await expect(page.getByRole('list', { name: 'Today' })).toBeVisible()
  await look('today')
}

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems in the ${theme} theme`, async ({
    page,
    openRoutines,
    isMobile,
  }) => {
    test.slow()
    // Tall enough that nothing is half scrolled away while it is measured.
    await page.setViewportSize({ width: isMobile ? 390 : 1280, height: 1600 })
    await page.emulateMedia({ colorScheme: theme })
    await openRoutines(page, routines, { habits })
    await everywhere(page, async (what) => {
      expect(await problems(page), what).toEqual([])
    })
  })
}

test('the empty list has no automatic accessibility problems', async ({ page, openRoutines }) => {
  await openRoutines(page)
  await expect(page.getByRole('button', { name: 'Start empty' })).toBeVisible()
  expect(await problems(page)).toEqual([])
})

/** What sticks out of a 320px screen. */
const spills = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main *, [role=dialog] *')]
      .filter((node) => {
        const box = node.getBoundingClientRect()
        const hidden = node.closest('.sr-only, .item-more, .fill, svg, [id^="Dnd"]')
        return !hidden && box.width > 0 && (box.right > 320.5 || box.left < -0.5)
      })
      .map((node) => `${node.tagName} ${node.className} ${node.textContent?.slice(0, 40)}`),
  )
/** What a finger would miss. */
const small = (page: Page) =>
  page
    .getByRole('main')
    .locator('button:not(.item-more), a, input')
    .evaluateAll((nodes) =>
      nodes
        .map((node) => ({ name: node.textContent, box: node.getBoundingClientRect() }))
        .filter(({ box }) => box.width > 0 && (box.width < 43.5 || box.height < 43.5))
        .map(({ name, box }) => `${name} ${box.width}x${box.height}`),
    )

for (const size of ['100%', '200%']) {
  test(`fits a small phone with text at ${size}`, async ({ page, openRoutines, isMobile }) => {
    test.skip(!isMobile, 'phones only')
    test.slow()
    await page.setViewportSize({ width: 320, height: 640 })
    await page.addInitScript((fontSize) => {
      addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = fontSize
      })
    }, size)
    await openRoutines(page, routines, { habits })
    await everywhere(page, async (what) => {
      await settled(page)
      expect(await spills(page), what).toEqual([])
      expect(await small(page), what).toEqual([])
    })
  })
}

test('a routine runs with the keyboard alone', async ({ page, openRoutines }) => {
  await openRoutines(page, [{ name: 'Morning', steps: ['One', 'Two', 'Three'] }])
  await page.getByRole('link', { name: /Morning/ }).press('Enter')
  const done = page.getByRole('button', { name: 'Done' })
  await done.focus()
  await page.keyboard.press('Enter')
  await expect(step(page)).toHaveText('Two')
  await expect(done).toBeFocused()
  await expect(page.getByRole('status').filter({ hasText: 'Step 2 of 3: Two' })).toHaveCount(1)
  // A key held down stays on one step.
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expect(step(page)).toHaveText('Three')
  await page.keyboard.press('Enter')
  await expect(step(page)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(done).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/routines')
})

test('with reduced motion nothing moves', async ({ page, openRoutines }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openRoutines(page, routines, { habits })
  await run(page, 'Morning')
  await press(page, /^Done/)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})
