import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { button, expect, field, press, Q, settled, test, title, write } from './open'

async function problems(page: Page) {
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}

/** Every step, empty and filled in, one after the other. */
async function* walk(page: Page) {
  yield
  for (const name of ['Business', 'Spiritual', 'Education', 'Others']) await press(page, name)
  yield
  await press(page, 'Next')
  await expect(title(page, Q.goal)).toBeVisible()
  yield
  await press(page, 'open a shop with my name on the door')
  yield
  await press(page, 'Next')
  await expect(title(page, Q.habit)).toBeVisible()
  yield
  await write(page, Q.habit, 'Write down every idea for the shop, however small it seems')
  yield
  await press(page, 'Next')
  await expect(title(page, Q.start)).toBeVisible()
  await expect(button(page, /^Write down/)).toBeVisible()
  yield
  await press(page, 'Later today')
  await expect(title(page, Q.end)).toBeVisible()
  yield
  await press(page, 'Back')
  await button(page, /^Write down/).click()
  await expect(page.getByText(/done today/)).toBeVisible()
  yield
}

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems in the ${theme} theme`, async ({ page, open }) => {
    test.slow()
    await page.emulateMedia({ colorScheme: theme })
    // Tall enough that nothing is half scrolled away while colours are measured.
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 412, height: 1100 })
    await open()
    for await (const _ of walk(page)) expect(await problems(page)).toEqual([])
    await press(page, 'Open today')
    await expect(button(page, 'No more hints')).toBeVisible()
    expect(await problems(page)).toEqual([])
  })
}

const spills = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main *')]
      .filter((node) => {
        const box = node.getBoundingClientRect()
        const hidden = node.closest('.sr-only, .spread, .flood, svg')
        return !hidden && box.width > 0 && (box.right > 320.5 || box.left < -0.5)
      })
      .map((node) => `${node.tagName} ${node.className} ${node.textContent?.slice(0, 40)}`),
  )

for (const size of ['100%', '200%']) {
  test(`fits a small phone with text at ${size}`, async ({ page, open, isMobile }) => {
    test.skip(!isMobile, 'phones only')
    await page.setViewportSize({ width: 320, height: 640 })
    await page.addInitScript((fontSize) => {
      addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = fontSize
      })
    }, size)
    await open()
    let n = 0
    for await (const _ of walk(page)) {
      await settled(page)
      if (process.env.SHOTS) {
        const path = `${process.env.SHOTS}/small-${size.slice(0, 3)}-${++n}.png`
        await page.screenshot({ path })
      }
      expect(await spills(page)).toEqual([])
    }
    // Each step begins at its top, however far the last one was scrolled.
    await press(page, 'Back')
    await press(page, 'Back')
    await expect(button(page, 'Not now')).toBeInViewport()
  })
}

test('by keyboard alone', async ({ page, open }) => {
  await open()
  const go = async (key: string, times = 1) => {
    for (let n = 0; n < times; n++) await page.keyboard.press(key)
  }
  /** The question has the focus. A key pressed twice by accident is only ignored for a moment after that. */
  const at = async (question: string) => {
    await expect(title(page, question)).toBeFocused()
    await page.waitForTimeout(350)
  }
  await at(Q.areas)
  await go('Tab')
  await expect(button(page, 'Health and fitness')).toBeFocused()
  await go('Space')
  await expect(button(page, 'Health and fitness')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Next').focus()
  await go('Enter')
  await at(Q.goal)
  await go('Tab')
  await expect(field(page)).toBeFocused()
  await page.keyboard.type('see the sea')
  await go('Enter')
  await at(Q.habit)
  await go('Tab', 2)
  await go('Enter')
  await expect(field(page)).toHaveValue('Walk around the block')
  await page.getByRole('radio', { name: 'Morning' }).focus()
  await go('ArrowRight')
  await expect(page.getByRole('radio', { name: 'Afternoon' })).toBeChecked()
  await field(page).focus()
  await go('Enter')
  await at(Q.start)
  await go('Tab')
  await go('Space')
  await at(Q.end)
  await go('Tab')
  await expect(button(page, 'Open today')).toBeFocused()
  await go('Enter')
  await expect(title(page, 'All done today')).toBeVisible()
})

test('nothing moves with reduced motion', async ({ page, open }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open()
  for await (const _ of walk(page)) {
    const moving = await page.evaluate(() => document.getAnimations().length)
    expect(moving).toBe(0)
  }
})

test('only transform and opacity move, and a tap in the middle of it counts', async ({
  page,
  open,
}) => {
  await open()
  await press(page, 'Personal')
  const properties = await page.evaluate(() =>
    document
      .getAnimations()
      .flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().flatMap(Object.keys))
      .filter((key) => !['offset', 'computedOffset', 'easing', 'composite'].includes(key)),
  )
  expect(properties.length).toBeGreaterThan(0)
  for (const name of properties) {
    expect(['opacity', 'transform', 'scale', 'rotate', 'translate']).toContain(name)
  }
  // Not `click`, which waits until nothing moves.
  await button(page, 'Mental').dispatchEvent('click')
  await button(page, 'Career').dispatchEvent('click')
  await expect(page.getByRole('button', { pressed: true })).toHaveText([
    'Career',
    'Mental',
    'Personal',
  ])
})
