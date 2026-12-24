import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import type { FakeSupabase } from '../fake-supabase'
import { expect, test } from '../signed-in'

const list = (page: Page) => page.getByRole('list', { name: 'Your areas' })
const names = (page: Page) => list(page).getByRole('button', { name: /^Edit / })
const rows = (server: FakeSupabase, me: { id: string }) =>
  [...server.data.account(me.id).rows.values()]
    .filter(({ table }) => table === 'categories')
    .map(({ row }) => row as Record<string, unknown>)
const row = (server: FakeSupabase, me: { id: string }, name: string) =>
  rows(server, me).find((each) => each.name === name)

async function add(page: Page, name: string, colour = 'Blue', icon = 'Star') {
  await page.getByRole('button', { name: 'New area' }).click()
  const sheet = page.getByRole('dialog', { name: 'New area' })
  await expect(sheet.getByRole('textbox', { name: 'Name' })).toBeFocused()
  await sheet.getByRole('textbox', { name: 'Name' }).fill(name)
  await sheet.getByRole('radio', { name: colour }).check()
  await sheet.getByRole('radio', { name: icon, exact: true }).check()
  await sheet.getByRole('button', { name: 'Add area' }).click()
  await expect(sheet).toHaveCount(0)
}

test('an area is added, changed and synced, and names stay apart', async ({ page, server, me }) => {
  await page.goto('/settings/areas')
  await expect(page.getByText('None yet.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Always there' }).getByRole('listitem')).toHaveCount(
    10,
  )
  await add(page, 'Orin 🎵', 'Pink', 'Music')
  await expect
    .poll(() => row(server, me, 'Orin 🎵'))
    .toMatchObject({
      color: 'relationships',
      icon: 'music',
    })

  await page.getByRole('button', { name: 'New area' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('textbox', { name: 'Name' }).fill('orin 🎵')
  await sheet.getByRole('button', { name: 'Add area' }).click()
  await expect(sheet.getByRole('alert')).toHaveText('You already have “Orin 🎵”.')
  await expect(sheet.getByRole('textbox', { name: 'Name' })).toBeFocused()
  await expect(sheet.getByRole('textbox', { name: 'Name' })).toHaveAttribute('maxlength', '40')
  await sheet.getByRole('textbox', { name: 'Name' }).fill('   ')
  await sheet.getByRole('button', { name: 'Add area' }).click()
  await expect(sheet.getByRole('alert')).toHaveText('Give it a name')
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Edit Orin 🎵' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit area' })
  await expect(edit.getByRole('radio', { name: 'Pink' })).toBeChecked()
  await expect(edit.getByRole('radio', { name: 'Music' })).toBeChecked()
  await edit.getByRole('textbox', { name: 'Name' }).fill('Songs')
  await edit.getByRole('radio', { name: 'Teal' }).check()
  await edit.getByRole('radio', { name: 'Palette' }).check()
  await edit.getByRole('textbox', { name: 'Name' }).press('Enter')
  await expect(edit).toHaveCount(0)
  await expect
    .poll(() => row(server, me, 'Songs'))
    .toMatchObject({
      color: 'personal',
      icon: 'palette',
    })
  await page.reload()
  await expect(names(page)).toHaveText(['Songs'])
})

test('areas are put in order by keyboard and by dragging', async ({ page, server, me }) => {
  await page.goto('/settings/areas')
  for (const name of ['One', 'Two', 'Three']) await add(page, name)
  await page.getByRole('button', { name: 'Move Three' }).press('ArrowUp')
  await expect(names(page)).toHaveText(['One', 'Three', 'Two'])
  const order = () =>
    rows(server, me)
      .filter((each) => !each.is_default)
      .sort((a, b) => Number(a.sort) - Number(b.sort))
      .map((each) => each.name)
  await expect.poll(order).toEqual(['One', 'Three', 'Two'])

  const grip = await page.getByRole('button', { name: 'Move One' }).boundingBox()
  const last = await page.getByRole('button', { name: 'Move Two' }).boundingBox()
  if (!grip || !last) throw new Error('No grips')
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  await page.mouse.move(grip.x + grip.width / 2, last.y + last.height, { steps: 12 })
  await page.mouse.up()
  await expect(names(page)).toHaveText(['Three', 'Two', 'One'])
  await expect.poll(order).toEqual(['Three', 'Two', 'One'])
  // A tap on the grip gives buttons, for whoever can't drag.
  await page.getByRole('button', { name: 'Move One' }).click()
  await page.getByRole('button', { name: 'Move One up' }).click()
  await expect.poll(order).toEqual(['Three', 'One', 'Two'])
  await page.reload()
  await expect(names(page)).toHaveText(['Three', 'One', 'Two'])
})

test('a deleted area leaves its things their colour, and can be undone', async ({
  page,
  server,
  me,
}) => {
  const area = server.save(me, 'categories', { name: 'Music', icon: 'music', color: 'career' })
  server.save(me, 'goals', { title: 'Play a song', category_id: area })
  server.save(me, 'tasks', { title: 'Buy strings', category_id: area })
  const tile = page.getByRole('img', { name: 'Music' })
  await page.goto('/goals')
  await expect(tile).toBeVisible()

  await page.goto('/settings/areas')
  const remove = async () => {
    await page.getByRole('button', { name: 'Edit Music' }).click()
    await page.getByRole('button', { name: 'Delete area' }).click()
    await expect(page.getByText('Music deleted')).toBeVisible()
    await expect(page.getByText('None yet.')).toBeVisible()
  }
  await remove()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(names(page)).toHaveText(['Music'])
  await remove()
  await expect.poll(() => row(server, me, 'Music')?.deleted_at).toBeTruthy()

  await page.goto('/goals')
  await expect(tile).toBeVisible()
  await expect(page.locator('[data-area="career"]').first()).toBeAttached()
  // It is no longer offered for something new.
  await page
    .getByRole('button', { name: /^Add (a )?goal$/ })
    .first()
    .click()
  await page.getByRole('button', { name: /^Life area/ }).click()
  await expect(page.getByRole('radio', { name: 'Music' })).toHaveCount(0)
})

for (const theme of ['light', 'dark'] as const) {
  test(`areas and their sheet are accessible, ${theme}`, async ({ page, server, me }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    server.save(me, 'categories', { name: 'Music', icon: 'music', color: 'career' })
    server.save(me, 'categories', {
      name: 'A very long name for one area of life',
      icon: 'star',
      color: 'education',
    })
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 412, height: 1800 })
    const check = async () => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual(
        [],
      )
    }
    await page.goto('/settings/areas')
    await expect(names(page)).toHaveCount(2)
    await check()
    await page.getByRole('button', { name: 'Edit Music' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await check()
  })
}
