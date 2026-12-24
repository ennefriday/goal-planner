import { card, expect, newEntry, paper, settled, test, typePin } from './open'

const DIR = '/tmp/claude-0/s/640483428527/scratchpad/jr-shots'
const MANY = [
  {
    title: 'A slow morning',
    text: 'I woke before the alarm and sat by the window with tea.\nThe street was quiet and I wrote down three things that matter this week.',
    mood: 4,
    tags: ['Family', 'Rest'],
  },
  {
    text: 'Quick note: call the bank about the savings account before Friday, and ask for the new rate.',
    tags: ['Money'],
    goal: 'Save for a house',
  },
  {
    title: 'What this month taught me',
    text: 'Small steps done daily beat big plans made once.',
    ago: 1,
    mood: 5,
    kind: 'reflection' as const,
    goal: 'Run a marathon',
    tags: ['Growth'],
  },
  { text: 'Argued with Tunde. I should have listened first.', ago: 1, mood: 2 },
  {
    title:
      'A very long title that somebody wrote without thinking about how it would look on a small phone in a list',
    text: 'Text',
    ago: 9,
    mood: 3,
    tags: ['A rather long tag name that goes on', 'Work', 'Family', 'Rest'],
    goal: 'Learn to speak Portuguese well enough to live there',
  },
  { text: 'Last year', ago: 400, mood: 1 },
]
for (const theme of ['light', 'dark'] as const) {
  test(`look ${theme}`, async ({ page, openJournal }, info) => {
    test.slow()
    const shot = async (name: string) => {
      await settled(page)
      await page.screenshot({ path: `${DIR}/${info.project.name}-${theme}-${name}.png` })
    }
    await page.emulateMedia({ colorScheme: theme })
    await openJournal(page)
    await shot('empty')
    await newEntry(page)
    await shot('new')
    await page.goto('/journal')
    await openJournal(page, MANY)
    await expect(card(page, 'A slow morning')).toBeVisible()
    await shot('list')
    await page.mouse.wheel(0, 700)
    await page.waitForTimeout(300)
    await shot('list2')
    await card(page, 'A slow morning').click()
    await paper(page).click()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(
      '\n## Plan\nRead **first**\n- one\ntwo\n\n[ ] Call mum\nPay rent\n\n> A line worth keeping\n',
    )
    await shot('editor')
    await page
      .getByRole('button', { name: /Mood|Today/ })
      .first()
      .click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await shot('details')
    await page.getByRole('button', { name: 'Edit tags' }).click()
    await expect(page.getByRole('dialog', { name: 'Edit tags' })).toBeVisible()
    await shot('tags')
    await page.goto('/journal/search')
    await page.getByRole('searchbox').fill('smal')
    await expect(card(page, 'What this month')).toBeVisible()
    await shot('search')
    await page.getByRole('button', { name: 'Filters' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await shot('filter')
    await page.goto('/journal')
    await page.getByRole('button', { name: 'Set a PIN' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await typePin(page, '482')
    await shot('pin')
    await typePin(page, '6')
    await page.getByRole('button', { name: 'Next' }).click()
    await typePin(page, '4826')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: 'Lock now' }).click()
    await typePin(page, '1111')
    await expect(page.getByText('Wrong PIN')).toBeVisible()
    await shot('locked')
    await page.goto('/settings')
    await page.getByRole('heading', { name: 'Journal lock' }).scrollIntoViewIfNeeded()
    await shot('settings')
  })
}
