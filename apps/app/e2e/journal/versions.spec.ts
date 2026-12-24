import type { Page } from '@playwright/test'
import type { FakeSupabase } from '../fake-supabase'
import { card, expect, paper, saved, test, title, wordsOf } from './open'

/** Another device changes the text of an entry, from the text the server has now or from an older one. */
function elsewhere(
  server: FakeSupabase,
  me: { id: string },
  id: string,
  words: string,
  base?: unknown,
) {
  const row = server.data.account(me.id).get('journal_entries', id)
  const change = {
    id: crypto.randomUUID(),
    table: 'journal_entries' as const,
    row_id: id,
    edited_at: new Date().toISOString(),
    fields: wordsOf(words),
    base: String(base ?? row?.text_change_id),
  }
  server.data.apply(me.id, [change])
}
const baseOf = (server: FakeSupabase, me: { id: string }, id: string) =>
  server.data.account(me.id).get('journal_entries', id)?.text_change_id
const sync = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

test('an open entry that nobody types in follows another device', async ({
  page,
  server,
  me,
  openJournal,
}) => {
  const [id = ''] = await openJournal(page, [{ text: 'Start' }])
  await card(page, 'Start').click()
  await expect(paper(page)).toHaveText('Start')
  elsewhere(server, me, id, 'Start and more')
  await sync(page)
  await expect(paper(page)).toHaveText('Start and more')
  await expect(page.getByText('changed on two devices')).toHaveCount(0)
})

for (const choice of ['this one', 'the other', 'both'] as const) {
  test(`text changed on both sides is kept twice, and the user keeps ${choice}`, async ({
    page,
    server,
    me,
    openJournal,
  }) => {
    const [id = ''] = await openJournal(page, [{ text: 'Start' }])
    await card(page, 'Start').click()
    const base = baseOf(server, me, id)
    elsewhere(server, me, id, 'From the laptop', base)
    await paper(page).click()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(' here')
    // What is being typed stays, and the clash makes one other version, not one for each save.
    await expect(page.getByText('changed on two devices')).toBeVisible()
    await page.keyboard.type(' and on')
    await expect(paper(page)).toHaveText('Start here and on')
    await expect
      .poll(() => saved(server, me).sort())
      .toEqual(['From the laptop', 'Start here and on'])

    await page.getByRole('button', { name: 'Compare' }).click()
    const sheet = page.getByRole('dialog', { name: 'Which text do you want?' })
    const version = (words: string) => sheet.getByRole('listitem').filter({ hasText: words })
    await expect(sheet.getByRole('listitem')).toHaveCount(2)
    if (choice === 'both') {
      await sheet.getByRole('button', { name: 'Keep both' }).click()
      await expect(page.getByText('Both are entries of their own now')).toBeVisible()
    } else {
      const words = choice === 'this one' ? 'Start here and on' : 'From the laptop'
      await version(words).getByRole('button', { name: 'Keep only this' }).click()
      await expect(paper(page)).toHaveText(words)
      await expect.poll(() => saved(server, me)).toEqual([words])
      await page.getByRole('button', { name: 'Undo', exact: true }).click()
      await expect(page.getByText('changed on two devices')).toBeVisible()
      return
    }
    await expect(page.getByText('changed on two devices')).toHaveCount(0)
    await page.goto('/journal')
    await expect(card(page, 'From the laptop')).toBeVisible()
    await expect(card(page, 'Start here and on')).toBeVisible()
    await expect(page.getByText('Two versions')).toHaveCount(0)
  })
}

test('an entry deleted elsewhere comes back when someone goes on writing in it', async ({
  page,
  server,
  me,
  openJournal,
}) => {
  const [id = ''] = await openJournal(page, [{ title: 'Trip', text: 'Start' }])
  await card(page, 'Trip').click()
  await expect(title(page)).toHaveValue('Trip')
  const { data } = server
  data.apply(me.id, [
    {
      ...{ id: crypto.randomUUID(), table: 'journal_entries', row_id: id },
      edited_at: new Date().toISOString(),
      fields: { deleted_at: new Date().toISOString() },
    },
  ])
  await sync(page)
  await expect.poll(() => saved(server, me)).toEqual([])
  await paper(page).click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' again')
  await expect.poll(() => saved(server, me)).toEqual(['Trip: Start again'])
})
