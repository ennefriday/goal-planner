import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { choose, expect, marathon, type Seed, settled, test, visit } from './open'

const LONG =
  'Finish the second draft of the scholarship application essay and send it to Mr Adeyemi-Oluwaseunfunmilayo before Friday evening'

const pathsOf = (seed: Seed) => {
  const { goal, plan, ten, shoes } = marathon(seed)
  seed.milestone(LONG, { plan_id: plan })
  seed.tasks([LONG], { milestone_id: ten })
  return {
    plan: `/goals/plans/${plan}`,
    ten: `/goals/milestones/${ten}`,
    shoes: `/goals/milestones/${shoes}`,
    empty: `/goals/plans/${seed.plan(LONG, { status: 'draft', goal_id: goal })}`,
  }
}

async function problems(page: Page) {
  // Colours are measured once nothing is fading any more.
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}

const closeSheet = (page: Page) => page.getByRole('button', { name: 'Close' }).click()

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems in the ${theme} theme`, async ({ page, seed }) => {
    test.slow()
    await page.emulateMedia({ colorScheme: theme })
    const paths = pathsOf(seed)
    for (const path of [paths.empty, paths.ten, paths.shoes, paths.plan]) {
      await visit(page, path)
      expect(await problems(page)).toEqual([])
    }
    await page.getByRole('button', { name: /^Show done/ }).click()
    expect(await problems(page)).toEqual([])
    await page.getByRole('button', { name: 'Change the order' }).click()
    expect(await problems(page)).toEqual([])
    for (const view of ['Timeline', 'Progress']) {
      await page.getByRole('radio', { name: view }).check()
      expect(await problems(page)).toEqual([])
    }
    await page.getByRole('button', { name: /^(Plan|Milestone) actions$/ }).click()
    expect(await problems(page)).toEqual([])
    await page.keyboard.press('Escape')
    await choose(page, 'Delete')
    await expect(page.getByRole('dialog', { name: 'Delete this plan?' })).toBeVisible()
    expect(await problems(page)).toEqual([])
    await closeSheet(page)
    await page.getByRole('button', { name: 'Edit' }).click()
    const sheet = page.getByRole('dialog', { name: 'Edit plan' })
    for (const part of ['Strategy', 'Dates', 'Belongs to']) {
      await sheet.getByRole('button', { name: new RegExp(`^${part}`) }).click()
    }
    // What was opened last has come into view by itself.
    await expect(sheet.getByRole('radio', { name: 'Nothing' })).toBeInViewport({ ratio: 1 })
    expect(await problems(page)).toEqual([])
  })
}

/** What sticks out of a 320px screen. */
const spills = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main *, [role=dialog] *')]
      .filter((node) => {
        const box = node.getBoundingClientRect()
        const hidden = node.closest('.sr-only, .item-more, svg, .fill')
        return !hidden && box.width > 0 && (box.right > 320.5 || box.left < -0.5)
      })
      .map((node) => `${node.tagName} ${node.className} ${node.textContent?.slice(0, 40)}`),
  )

for (const size of ['100%', '200%']) {
  test(`fits a small phone with text at ${size}`, async ({ page, seed, isMobile }) => {
    test.skip(!isMobile, 'phones only')
    await page.setViewportSize({ width: 320, height: 640 })
    await page.addInitScript((fontSize) => {
      addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = fontSize
      })
    }, size)
    const paths = pathsOf(seed)
    const check = async () => {
      await settled(page)
      expect(await spills(page)).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    }
    for (const path of [paths.empty, paths.shoes, paths.ten]) {
      await visit(page, path)
      await check()
    }
    await page.getByRole('button', { name: 'Add task' }).click()
    await check()
    await visit(page, paths.plan)
    await check()
    await page.getByRole('button', { name: 'Change the order' }).click()
    await check()
    for (const view of ['Timeline', 'Progress']) {
      await page.getByRole('radio', { name: view }).check()
      await check()
    }
    await page.getByRole('button', { name: /^(Plan|Milestone) actions$/ }).click()
    await check()
    await page.keyboard.press('Escape')
    await choose(page, 'Delete')
    await expect(page.getByRole('dialog', { name: 'Delete this plan?' })).toBeVisible()
    await check()
  })
}

test('everything you can tap is at least 44px', async ({ page, seed, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await page.setViewportSize({ width: 390, height: 844 })
  const paths = pathsOf(seed)
  for (const path of Object.values(paths)) {
    await visit(page, path)
    const small = await page
      .getByRole('main')
      .locator('button:not(.item-more), a, input')
      .evaluateAll((nodes) =>
        nodes
          .map((node) => ({ name: node.textContent, box: node.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0 && Math.round(Math.min(box.width, box.height)) < 44)
          .map(({ name, box }) => `${name} ${box.width}x${box.height}`),
      )
    expect(small).toEqual([])
  }
})

test('works with the keyboard alone', async ({ page, seed }) => {
  const { plan } = marathon(seed)
  await visit(page, `/goals/plans/${plan}`)
  const keys = page.keyboard

  // The menu: arrows move, Escape closes, and a choice returns to the button.
  const more = page.getByRole('button', { name: /^(Plan|Milestone) actions$/ })
  await more.focus()
  await keys.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Complete plan' })).toBeFocused()
  await keys.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: 'Delete' })).toBeFocused()
  await keys.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Complete plan' })).toBeFocused()
  await keys.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(more).toBeFocused()
  await keys.press('Enter')
  await keys.press('End')
  await keys.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Delete this plan?' })).toBeVisible()
  await keys.press('Escape')
  await expect(more).toBeFocused()

  // A milestone: tick it, go past its name, open it, add a task.
  const shoes = page.getByRole('checkbox', { name: 'Get fitted for proper shoes' })
  await shoes.focus()
  await keys.press('Space')
  await expect(shoes).toBeChecked()
  await expect(shoes).toBeFocused()
  await keys.press('Space')
  await expect(shoes).not.toBeChecked()
  await keys.press('Tab')
  await expect(page.getByRole('link', { name: /^Get fitted/ })).toBeFocused()
  await keys.press('Tab')
  const toggle = page.getByRole('button', { name: 'Steps in Get fitted for proper shoes' })
  await expect(toggle).toBeFocused()
  await keys.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await keys.press('Tab')
  await keys.press('Enter')
  await expect(page.getByLabel('New task')).toBeFocused()
  await keys.type('Call the shop')
  await keys.press('Enter')
  await expect(
    page.getByRole('list', { name: 'Tasks in Get fitted for proper shoes' }),
  ).toContainText('Call the shop')
  await expect(page.getByLabel('New task')).toHaveValue('')
})

test('with reduced motion nothing moves', async ({ page, seed }) => {
  const moving = () => page.evaluate(() => document.getAnimations().length)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const { plan } = marathon(seed)
  await visit(page, `/goals/plans/${plan}`)
  await page.getByRole('checkbox', { name: 'Get fitted for proper shoes' }).check()
  expect(await moving()).toBe(0)
  await page.getByRole('button', { name: 'Steps in Finish a practice race' }).click()
  expect(await moving()).toBe(0)
  await page.getByRole('button', { name: /^(Plan|Milestone) actions$/ }).click()
  expect(await moving()).toBe(0)
})
