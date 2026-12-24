import type { Page } from '@playwright/test'
import { card, daysAgo, expect, newEntry, restart, saved, test } from './open'

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Details' })
const openDetails = async (page: Page) => {
  await page
    .getByRole('main')
    .getByRole('button', { name: /^(Mood|Today|Yesterday)/ })
    .click()
  await expect(sheet(page)).toBeVisible()
  return sheet(page)
}
const part = (page: Page, name: string) =>
  sheet(page).getByRole('button', { name: new RegExp(`^${name}`) })

test('everything about an entry can be chosen before its first word', async ({
  page,
  server,
  me,
  openJournal,
}) => {
  server.save(me, 'goals', { title: 'Run a marathon' })
  await openJournal(page)
  await newEntry(page)
  const details = await openDetails(page)
  await details.getByRole('radio', { name: 'Great' }).check()
  await details.getByRole('textbox', { name: 'New tag' }).fill('Morning')
  await page.keyboard.press('Enter')
  await expect(details.getByRole('checkbox', { name: 'Morning' })).toBeChecked()
  await details.getByRole('radio', { name: 'Reflection' }).check()
  await part(page, 'Goal').click()
  await details.getByRole('radio', { name: 'Run a marathon' }).check()
  await expect(part(page, 'Goal')).toContainText('Run a marathon')
  await part(page, 'Date').click()
  await details.getByLabel('Date of this entry').fill(daysAgo(1))
  await details.getByRole('button', { name: 'Done' }).click()
  expect(saved(server, me)).toEqual([])

  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Up early')
  await expect.poll(() => saved(server, me)).toEqual(['Up early'])
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toContainText('Yesterday')
  const entry = card(page, 'Up early')
  await expect(entry).toContainText('Reflection')
  await expect(entry).toContainText('Morning')
  await expect(entry).toContainText('Run a marathon')
  await expect(entry).toContainText('Mood: great')
})

test('each choice is saved at once, and can be taken back', async ({ page, openJournal }) => {
  await openJournal(page, [{ text: 'Up early', mood: 5, tags: ['Morning'], goal: 'Run' }])
  await card(page, 'Up early').click()
  const details = await openDetails(page)
  await details.getByRole('button', { name: 'Clear the mood' }).click()
  await expect(details.getByRole('radio', { name: 'Great' })).not.toBeChecked()
  await details.getByRole('checkbox', { name: 'Morning' }).uncheck()
  await part(page, 'Goal').click()
  await details.getByRole('radio', { name: 'Nothing' }).check()
  await expect(part(page, 'Goal')).toContainText('None')
  await page.goBack()
  await expect(details).toHaveCount(0)
  await restart(page)
  await expect(page.getByRole('button', { name: 'Today · Add mood or tags' })).toBeVisible()
  await openDetails(page)
  await details.getByRole('checkbox', { name: 'Morning' }).check()
  await details.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(card(page, 'Up early')).toContainText('Morning')
})

test('tags are renamed and removed in one place, and a removed one can come back', async ({
  page,
  openJournal,
}) => {
  await openJournal(page, [
    { text: 'First', tags: ['Wrk', 'Family'] },
    { text: 'Second', tags: ['Wrk'], ago: 1 },
  ])
  await card(page, 'First').click()
  await openDetails(page)
  await page.getByRole('button', { name: 'Edit tags' }).click()
  const tags = page.getByRole('dialog', { name: 'Edit tags' })
  await expect(tags.getByText('2 entries')).toBeVisible()
  const name = tags.getByRole('textbox', { name: 'Name of the tag Wrk' })
  await name.fill('family')
  await name.press('Enter')
  await expect(tags.getByRole('alert')).toHaveText('You already have a tag with this name')
  await name.fill('Work')
  await name.press('Enter')
  await expect(tags.getByRole('textbox', { name: 'Name of the tag Work' })).toBeVisible()
  await tags.getByRole('button', { name: 'Remove the tag Work' }).click()
  await expect(page.getByText('Tag removed. Its entries stay.')).toBeVisible()
  await expect(tags.getByRole('listitem')).toHaveCount(1)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(tags.getByRole('listitem')).toHaveCount(2)
  await page.goto('/journal')
  await expect(card(page, 'Second')).toContainText('Work')
})

test('a long journal brings older days in while scrolling, and never splits a day', async ({
  page,
  openJournal,
}) => {
  await openJournal(
    page,
    Array.from({ length: 130 }, (_, n) => ({ text: `Entry ${n}.`, ago: Math.floor(n / 2) })),
  )
  await expect(card(page, 'Entry 0.')).toBeVisible()
  expect(await page.getByRole('main').getByRole('link').count()).toBeLessThan(100)
  await expect(async () => {
    await page.mouse.wheel(0, 3000)
    await page.evaluate(() => scrollBy(0, 3000))
    await expect(card(page, 'Entry 129.')).toBeVisible({ timeout: 200 })
  }).toPass()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(65)
  await expect(page.getByRole('button', { name: 'Show older days' })).toHaveCount(0)
})
