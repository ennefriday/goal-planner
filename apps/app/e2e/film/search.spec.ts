// biome-ignore-all lint: a tool, not a test. Search and the keys, for the films.
import { onDesk, onPhone, ready, shoot, test } from './shoot'

const field = (page: any) => page.getByRole('combobox', { name: 'Search' })
const type = async (page: any, words: string) => {
  await field(page).fill(words)
  await page.waitForTimeout(1200)
}

test.describe('phone', () => {
  onPhone()
  const SEARCHES: [string, string][] = [
    ['search-empty', ''],
    ['search-results', 'run'],
    ['search-typo', 'runing shoes'],
  ]
  for (const [name, words] of SEARCHES)
    test(name, async ({ page, film }) => {
      await film({ path: '/goals', life: { done: 3 } })
      await page.getByRole('button', { name: 'Search', exact: true }).click()
      await field(page).waitFor()
      if (words) await type(page, words)
      else await page.waitForTimeout(900)
      await shoot(page, name, { focus: true, at: { 'field:Search': field(page) } })
    })
})

test.describe('desk', () => {
  onDesk()

  test('desk-search', async ({ page, film }) => {
    await film({ life: { done: 3 } })
    await page.keyboard.press('Control+k')
    await field(page).waitFor()
    await type(page, 'run')
    await shoot(page, 'desk-search', { focus: true, at: { 'field:Search': field(page) } })
  })

  test('desk-shortcuts', async ({ page, film }) => {
    await film({ life: { done: 3 } })
    await page.keyboard.press('?')
    await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).waitFor()
    await page.waitForTimeout(900)
    await ready(page)
    await shoot(page, 'desk-shortcuts')
  })
})
