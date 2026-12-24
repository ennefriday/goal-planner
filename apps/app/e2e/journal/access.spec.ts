import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import {
  card,
  expect,
  go,
  PIN,
  paper,
  type SeedEntry,
  settled,
  styles,
  test,
  typePin,
  wordsOf,
} from './open'

const ENTRIES: SeedEntry[] = [
  { title: 'A slow morning', text: 'Tea by the window.', mood: 4, tags: ['Family', 'Rest'] },
  { text: 'Quick note about the bank', tags: ['Money'], goal: 'Save for a house' },
  { title: 'What this month taught me', text: 'Small steps.', ago: 1, mood: 5, kind: 'reflection' },
  {
    title: `A very long title ${'that goes on '.repeat(8)}`,
    text: 'Donaudampfschifffahrtsgesellschaftskapitän',
    ago: 400,
  },
]

async function problems(page: Page) {
  // Colours are measured once nothing is fading any more.
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}
const tooWide = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const startPin = async (page: Page) => {
  await page.getByRole('button', { name: 'Set a PIN' }).click()
  await typePin(page, PIN)
}

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems in the ${theme} theme`, async ({
    page,
    server,
    me,
    openJournal,
  }) => {
    test.slow()
    // Tall enough for all of it, because what is half scrolled away can't be measured.
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 1800 })
    await page.emulateMedia({ colorScheme: theme })
    await openJournal(page)
    expect(await problems(page), 'empty').toEqual([])
    const [id = ''] = await openJournal(page, ENTRIES)
    expect(await problems(page), 'list').toEqual([])
    const change = { id: crypto.randomUUID(), table: 'journal_entries' as const, row_id: id }
    const edited_at = new Date().toISOString()
    server.data.apply(me.id, [{ ...change, edited_at, fields: wordsOf('From another device') }])
    await go(page, `/journal/${id}`)
    await expect(page.getByText('changed on two devices')).toBeVisible()
    await paper(page).click()
    await page.keyboard.press('Control+End')
    await page.keyboard.type('\n# Plan\n- one\n\n\n[ ] Call\nPay\n\n\n> Said')
    await expect(page.getByText('Saved', { exact: true })).toBeVisible()
    expect(await problems(page), 'editor').toEqual([])
    await page.getByRole('button', { name: 'Compare' }).click()
    await expect(page.getByRole('listitem').first()).toBeVisible()
    expect(await problems(page), 'versions').toEqual([])
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: /^Mood/ }).click()
    await page.getByRole('button', { name: /^Goal/ }).click()
    expect(await problems(page), 'details').toEqual([])
    await page.getByRole('button', { name: 'Edit tags' }).click()
    await expect(page.getByRole('dialog', { name: 'Edit tags' })).toBeVisible()
    expect(await problems(page), 'tags').toEqual([])
    await go(page, '/journal/search?mood=5')
    await page.getByRole('searchbox').fill('small')
    await expect(page.locator('mark').first()).toBeVisible()
    expect(await problems(page), 'search').toEqual([])
    await page.getByRole('button', { name: 'Filters (1)' }).click()
    expect(await problems(page), 'filters').toEqual([])
    await go(page, '/journal')
    await startPin(page)
    expect(await problems(page), 'new PIN').toEqual([])
    await page.getByRole('button', { name: 'Next' }).click()
    await typePin(page, PIN)
    await expect(page.getByText('Your journal has a lock now')).toBeVisible()
    await go(page, '/journal')
    for (let n = 0; n < 5; n++) await typePin(page, '1111')
    await expect(page.getByText(/Too many tries/)).toBeVisible()
    expect(await problems(page), 'locked').toEqual([])
    for (const name of ['account', 'lock']) {
      await go(page, `/settings/${name}`)
      expect(await problems(page), name).toEqual([])
    }
  })
}

test('nothing is cut off on a small phone or with text twice as large', async ({
  page,
  openJournal,
}) => {
  test.slow()
  const [first = ''] = await openJournal(page, ENTRIES)
  const enlarge = (size: string) => page.addStyleTag({ content: `html { font-size: ${size} }` })
  for (const [width, size] of [
    [320, '100%'],
    [390, '200%'],
  ] as const) {
    await page.setViewportSize({ width, height: 700 })
    for (const path of [
      '/journal',
      `/journal/${first}`,
      '/journal/search?kind=daily',
      '/settings',
      '/settings/account',
      '/settings/lock',
    ]) {
      await go(page, path)
      await enlarge(size)
      expect(await tooWide(page), `${path} at ${width}`).toBe(0)
    }
    await go(page, `/journal/${first}`)
    await enlarge(size)
    // Every style can be reached by scrolling the bar.
    const bar = styles(page).getByRole('button', { name: 'Undo typing' })
    await bar.scrollIntoViewIfNeeded()
    await expect(bar).toBeInViewport()
    await page.getByRole('button', { name: /^Mood/ }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()
    expect(await sheet.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0)
  }
  await go(page, '/journal')
  await startPin(page)
  await enlarge('200%')
  const sheet = page.getByRole('dialog')
  expect(await sheet.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0)
})

test('an entry can be written and styled with a keyboard alone', async ({
  page,
  isMobile,
  openJournal,
}) => {
  test.skip(isMobile, 'a desktop has the keyboard')
  await openJournal(page, [{ text: 'First' }])
  await page.getByRole('link', { name: 'New entry' }).focus()
  await page.keyboard.press('Enter')
  await expect(paper(page)).toBeFocused()
  await page.keyboard.type('Words')
  for (let n = 0; n < 4; n++) await page.keyboard.press('Shift+Tab')
  await expect(styles(page).getByRole('button', { name: 'Heading' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(paper(page).locator('h2')).toHaveText('Words')
  await page.goBack()
  await card(page, 'Words').focus()
  await page.keyboard.press('Enter')
  await expect(paper(page)).toHaveText('Words')
})
