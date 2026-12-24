import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { block, expect, habitId, readAll, saveLife, settled, test } from './open'

async function problems(page: Page) {
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems in the ${theme} theme`, async ({
    page,
    openApp,
    server,
    me,
  }) => {
    test.slow()
    await page.emulateMedia({ colorScheme: theme })
    await openApp(page, [], '/progress')
    await readAll(page)
    expect(await problems(page)).toEqual([])
    saveLife(server, me, { days: 420 })
    for (const address of ['unit=week', 'unit=month', `unit=year&habit=${habitId(3)}`]) {
      await page.goto(`/progress?${address}`)
      await expect(block(page, 'Done').getByRole('radio').first()).toBeVisible()
      await readAll(page)
      await block(page, 'Done').getByRole('radio').first().focus()
      for (const how of await page.getByRole('button', { name: 'How is this counted?' }).all()) {
        await how.click()
      }
      expect(await problems(page)).toEqual([])
    }
    await block(page, 'The year').getByRole('button', { name: 'Read ten pages' }).click()
    expect(await problems(page)).toEqual([])
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
  })
}

for (const size of ['100%', '200%']) {
  test(`fits a small phone with text at ${size}`, async ({
    page,
    openApp,
    server,
    me,
    isMobile,
  }) => {
    test.skip(!isMobile, 'phones only')
    saveLife(server, me, { days: 420 })
    await page.setViewportSize({ width: 320, height: 640 })
    await openApp(page, [], '/progress?unit=month')
    await page.addStyleTag({ content: `html { font-size: ${size} }` })
    await page.setViewportSize({ width: 320, height: 6000 })
    await readAll(page)
    for (const chosen of await block(page, 'Done').getByRole('radio').all()) {
      await chosen.focus()
      const wide = await page.evaluate(() =>
        [...document.querySelectorAll('main *')]
          .filter((node) => {
            const box = node.getBoundingClientRect()
            return (
              !node.closest('.sr-only, svg, [role=progressbar] > *') &&
              (box.right > 320.5 || box.left < -0.5)
            )
          })
          .map((node) => node.outerHTML.slice(0, 120)),
      )
      expect(wide).toEqual([])
    }
    // No name on the wall is cut or runs out of its tile.
    const tiles = block(page, 'Life areas').getByRole('listitem')
    await expect(tiles.filter({ hasText: 'Spiritual' })).toBeVisible()
    await settled(page)
    const cut = await tiles.evaluateAll((all) =>
      all.flatMap((tile) => {
        const { right, bottom } = tile.getBoundingClientRect()
        const texts = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT)
        const found: string[] = []
        while (texts.nextNode()) {
          const words = document.createRange()
          words.selectNodeContents(texts.currentNode)
          const box = words.getBoundingClientRect()
          if (box.right > right - 8 || box.bottom > bottom) found.push(words.toString())
        }
        return found
      }),
    )
    expect(cut).toEqual([])
  })
}

test('works with a keyboard alone, with one stop for each chart', async ({
  page,
  openApp,
  isMobile,
}) => {
  test.skip(isMobile, 'a keyboard')
  const habits = [
    { id: habitId(1), name: 'Read', area: 'education', age: 60, done: [1, 2] },
    { id: habitId(2), name: 'Run', area: 'health', age: 60, done: [1] },
  ]
  await openApp(page, habits, '/progress')
  await readAll(page)
  await page.getByRole('radio', { name: 'Week' }).focus()
  const stops: string[] = []
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    stops.push(
      await page.evaluate(() => {
        const at = document.activeElement
        return at?.getAttribute('aria-label') ?? at?.textContent ?? ''
      }),
    )
  }
  expect(stops).toEqual([
    'Earlier',
    'Later',
    'How is this counted?',
    expect.stringMatching(/^Mon.*done$/),
    'How is this counted?',
    'All habits',
    'Day',
    expect.stringMatching(/^Wed.*done$/),
    'How is this counted?',
    expect.stringMatching(/^Read/),
    expect.stringMatching(/^Run/),
    'How is this counted?',
  ])
})

test('nothing moves with reduced motion', async ({ page, openApp, server, me }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  saveLife(server, me, { days: 60 })
  await openApp(page, [], '/progress')
  await expect(block(page, 'Done').getByRole('radio').first()).toBeVisible()
  await page.getByRole('radio', { name: 'Month' }).check()
  await expect(page.getByText('December', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('the bars grow once, by movement only', async ({ page, openApp, server, me }) => {
  saveLife(server, me, { days: 60 })
  await openApp(page, [], '/progress')
  const first = block(page, 'Done').getByRole('radio').first()
  await expect(first).toBeVisible()
  await settled(page)
  const moving = page.evaluate(
    () =>
      new Promise<string[]>((done) => {
        const seen = new Set<string>()
        const until = performance.now() + 700
        const look = () => {
          for (const each of document.getAnimations()) {
            const { target } = each.effect as KeyframeEffect
            if (!target?.closest('fieldset')) continue
            seen.add('transitionProperty' in each ? String(each.transitionProperty) : 'again')
          }
          if (performance.now() < until) requestAnimationFrame(look)
          else done([...seen])
        }
        look()
      }),
  )
  await page.getByRole('button', { name: 'Earlier' }).click()
  // In another week they glide to their new heights, and don't start over.
  for (const each of await moving)
    expect(['transform', 'opacity', 'scale', 'translate']).toContain(each)
})
