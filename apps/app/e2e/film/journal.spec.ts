// biome-ignore-all lint: a tool, not a test. The journal, for the films.
import { batch, checks, daysAgo, doc, entry, entryId, goals, h, p, quote } from './life'
import { onPhone, ready, shoot, test } from './shoot'

onPhone()

const writing = (add: any) => {
  const body = doc(
    h('Where I started'),
    p('Three months ago I could not reach the corner. This morning I ran past the river and back.'),
    checks(
      ['Sleep before eleven', true],
      ['Lay out my shoes', true],
      ['Eat something light', false],
    ),
    quote('Slow is still forward.'),
  )
  entry(add, 40, {
    ago: 0,
    title: 'Before the race',
    mood: 5,
    kind: 'reflection',
    goal: goals.run,
    tags: ['running', 'grateful'],
    text: 'Where I started. Three months ago I could not reach the corner. This morning I ran past the river and back. Slow is still forward.',
    body,
  })
}
const seeded = (server: any, me: any, more: (add: any) => void) => () => {
  const { add, save } = batch(server, me)
  more(add)
  save()
}
const paper = (page: any) => page.getByRole('textbox', { name: 'Text', exact: true })

test('journal-long', async ({ page, film }) => {
  await film({ path: '/journal' })
  await shoot(page, 'journal-long', { long: 3200 })
})

test('journal-new-empty', async ({ page, film }) => {
  await film({ path: '/journal/new' })
  await paper(page).waitFor()
  await page.waitForTimeout(800)
  await shoot(page, 'journal-new-empty', { focus: true })
})

test('journal-writing and details', async ({ page, film, server, me }) => {
  await film({ path: `/journal/${entryId(40)}`, also: seeded(server, me, writing) })
  await paper(page).waitFor()
  await page.waitForTimeout(1000)
  await shoot(page, 'journal-writing', { long: true })
  await page.setViewportSize({ width: 390, height: 844 })
  // The quiet line above the title: mood, kind, goal and tags.
  await page
    .getByRole('main')
    .getByRole('button')
    .filter({ hasText: /Reflection/ })
    .first()
    .click()
  await page.getByRole('dialog', { name: 'Details' }).waitFor()
  await ready(page)
  await shoot(page, 'journal-details', { long: true })
})

test('journal-search', async ({ page, film }) => {
  await film({ path: '/journal/search' })
  const field = page
    .getByRole('searchbox')
    .or(page.getByRole('textbox', { name: 'Words' }))
    .first()
  await field.fill('run')
  await page.getByRole('list', { name: 'Entries found' }).waitFor()
  await page.waitForTimeout(900)
  await shoot(page, 'journal-search', { at: { 'field:Words': field } })
})

test('journal-lock', async ({ page, film }) => {
  await film({ path: '/settings/lock' })
  const type = async () => {
    for (const digit of '4826') await page.getByRole('button', { name: digit, exact: true }).click()
  }
  await page.getByRole('button', { name: 'Set a PIN' }).click()
  await type()
  await page.getByRole('button', { name: 'Next' }).click()
  await type()
  await page.getByText('Your journal has a lock now').waitFor()
  await page.waitForFunction(() => !history.state?.goalwrenSheets)
  await page.waitForTimeout(600)
  await page.goto('/journal')
  await page.getByRole('button', { name: '1', exact: true }).waitFor()
  await page.waitForTimeout(1500)
  await shoot(page, 'journal-lock')
})

test('journal-two-versions', async ({ page, film, server, me }) => {
  await film({
    path: `/journal/${entryId(1)}`,
    also: seeded(server, me, (add) => {
      const text =
        'Nearly skipped the run. Went anyway, and my sister came too. Tomorrow the shoes go by the door.'
      add(
        'journal_entries',
        {
          day: daysAgo(0),
          kind: 'daily',
          title: 'Went anyway',
          plain_text: text,
          body: doc(p(text)),
          mood: 4,
          conflict_of: entryId(1),
        },
        entryId(41),
        `${daysAgo(0)}T06:00:00Z`,
      )
    }),
  })
  await paper(page).waitFor()
  await page.waitForTimeout(1000)
  await shoot(page, 'journal-two-versions')
  await page.getByLabel('Two versions').getByRole('button').first().click()
  await page.getByRole('dialog').waitFor()
  await page.waitForTimeout(900)
  await shoot(page, 'journal-two-versions-sheet', { long: true })
})
