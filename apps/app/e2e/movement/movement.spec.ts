import type { Page } from '@playwright/test'
import { habitId, onToday } from '../habits/open'
import {
  expect,
  group,
  namesIn,
  quickAdd,
  row,
  savedTasks,
  settled,
  test,
  tick,
} from '../tasks/open'
import { jumped, moved, watchMovement } from './watch'

const TASKS = ['One', 'Two', 'Three'].map((title, sort) => ({ title, due: 0, sort }))
const HABITS = [
  { id: habitId(1), name: 'Pray', done: [1, 2, 3] },
  { id: habitId(2), name: 'Drink water', target: 8, unit: 'glasses', done: [1] },
]
const count = (page: Page, words: string) => page.getByText(words, { exact: true })

test('numbers roll to their new value, and only that is on the page', async ({ page, openApp }) => {
  await watchMovement(page)
  await openApp(page, HABITS)
  await settled(page)
  await moved(page)
  await jumped(page)
  // Every text the count ever holds, also half-way.
  await count(page, '0 of 2 done').evaluate((node) => {
    const seen = new Set<string | null>()
    Object.assign(window, { seen })
    new MutationObserver(() => seen.add(node.textContent)).observe(node, {
      childList: true,
      subtree: true,
      characterData: true,
    })
  })
  await onToday(page, 'Pray').click()
  await expect(count(page, '1 of 2 done')).toBeVisible()
  await expect(onToday(page, 'Pray')).toContainText('4 day streak')
  await settled(page)
  const seen = await page.evaluate(() => [...(window as never as { seen: Set<string> }).seen])
  expect(seen).toEqual(['1 of 2 done'])
  // In one piece again, and nothing has moved to make room.
  await expect(page.locator('.roll')).toHaveCount(0)
  expect(await jumped(page)).toBe(0)
  const all = await moved(page)
  expect(all.filter((name) => name === 'roll-in')).toHaveLength(2)
  expect(all.filter((name) => name === 'flicker')).toHaveLength(1)
  await onToday(page, 'Drink water').click()
  await expect(onToday(page, 'Drink water')).toContainText('1 of 8 glasses')
  await expect.poll(() => moved(page)).toContain('roll-in')
})

test('a streak that gets shorter doesn’t flicker', async ({ page, openApp }) => {
  await watchMovement(page)
  await openApp(page, [{ ...HABITS[0], id: habitId(1), name: 'Pray', done: [0, 1, 2, 3] }])
  await moved(page)
  await onToday(page, 'Pray').click()
  await expect(onToday(page, 'Pray')).toContainText('3 day streak')
  await settled(page)
  expect(await moved(page)).not.toContain('flicker')
})

test('a finished task fades, and the others close the gap', async ({ page, openTasks }) => {
  await watchMovement(page)
  await openTasks(page, [...TASKS, { title: 'Later', due: 1 }])
  await settled(page)
  await tick(page, 'One').check()
  await expect.poll(() => namesIn(page, 'Today'), { timeout: 6000 }).toEqual(['Two', 'Three'])
  await settled(page)
  const all = await moved(page)
  expect(all).toEqual(
    expect.arrayContaining(['fade One', 'glide Two', 'glide Three', 'glide This week']),
  )
  expect(all.filter((name) => name.startsWith('wrong'))).toEqual([])
  // The next group glides as a whole, and its rows go along with it.
  expect(all).not.toContain('glide Later')
  await expect(page.locator('[inert]')).toHaveCount(0)
})

test('a new task slides in, and a changed date takes one to its new place', async ({
  page,
  openTasks,
}) => {
  await watchMovement(page)
  await openTasks(page, TASKS)
  await settled(page)
  await moved(page)
  await quickAdd(page).click()
  await page.getByRole('radio', { name: 'Today' }).check()
  await quickAdd(page).fill('Four')
  await quickAdd(page).press('Enter')
  await expect.poll(() => namesIn(page, 'Today')).toContain('Four')
  await settled(page)
  expect(await moved(page)).toContain('glide Four')
  await row(page, 'Two').click()
  const sheet = page.getByRole('dialog', { name: 'Task' })
  await sheet.getByRole('button', { name: /^Date/ }).click()
  await sheet.getByRole('radio', { name: 'Tomorrow' }).check()
  await expect.poll(() => namesIn(page, 'This week')).toEqual(['Two'])
  await settled(page)
  const all = await moved(page)
  expect(all).toContain('glide Two')
  expect(all).not.toContain('fade Two')
})

test('a new order glides, on Habits and in a checklist', async ({ page, openTasks, openApp }) => {
  await watchMovement(page)
  await openTasks(page, [
    { title: 'Pack', due: 0, checklist: [{ title: 'Tent' }, { title: 'Rope' }] },
  ])
  await row(page, 'Pack').click()
  const sheet = page.getByRole('dialog', { name: 'Task' })
  await sheet.waitFor()
  await settled(page)
  await sheet.getByRole('button', { name: 'Move Tent', exact: true }).press('ArrowDown')
  await expect(
    sheet.getByRole('list', { name: 'Checklist' }).getByRole('checkbox').first(),
  ).toHaveAccessibleName('Rope')
  expect(await moved(page)).toEqual(expect.arrayContaining(['glide Tent', 'glide Rope']))
  await openApp(page, HABITS, '/habits')
  await page.getByRole('button', { name: 'Change the order' }).click()
  await moved(page)
  await page.getByRole('button', { name: 'Move Pray down' }).click()
  await expect(page.getByRole('listitem').first()).toContainText('Drink water')
  expect((await moved(page)).filter((name) => name.startsWith('glide'))).toHaveLength(2)
})

test('what is pressed waits for the finger, so no tap is lost', async ({ page, openTasks }) => {
  await watchMovement(page, 12)
  await openTasks(page, TASKS)
  await settled(page)
  await tick(page, 'One').check()
  await expect.poll(() => namesIn(page, 'Today'), { timeout: 6000 }).toEqual(['Two', 'Three'])
  // Three is still on its way up. It is pressed where it is now, and let go much later.
  const box = await row(page, 'Three').boundingBox()
  if (!box) throw new Error('Three is not on the screen')
  await page.mouse.move(box.x + box.width / 2, box.y + 8)
  await page.mouse.down()
  await page.waitForTimeout(1500)
  const later = await row(page, 'Three').boundingBox()
  expect(Math.abs((later?.y ?? 0) - box.y)).toBeLessThan(box.height)
  await page.mouse.up()
  await expect(page.getByRole('dialog', { name: 'Task' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Three')
})

test('icons answer when they are used, once', async ({ page, openTasks }) => {
  await watchMovement(page)
  await openTasks(page, TASKS)
  await moved(page)
  const icons: string[] = []
  const soFar = async () => {
    icons.push(...(await moved(page)).filter((name) => name.startsWith('icon')))
    return icons
  }
  await page.getByRole('button', { name: 'Change the order' }).click()
  await expect.poll(soFar).toEqual(['icon lucide-check'])
  await page.getByRole('button', { name: 'Done with the order' }).click()
  await expect.poll(soFar).toEqual(['icon lucide-check', 'icon lucide-arrow-down-up'])
  await page.getByRole('button', { name: 'Add task' }).filter({ visible: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await settled(page)
  expect((await soFar()).slice(2)).toEqual(['icon lucide-plus'])
})

test('with less motion nothing moves at all', async ({ page, server, me, openTasks }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await watchMovement(page)
  await openTasks(page, TASKS, '/')
  await tick(page, 'One').or(onToday(page, 'One')).click()
  await expect(count(page, '1 of 3 done')).toBeVisible()
  await expect(page.locator('.roll')).toHaveCount(0)
  // The screen is ahead of the storage, and a reload would cut the saving short.
  await expect.poll(() => savedTasks(server, me), { timeout: 15_000 }).toContain('One done')
  await page.goto('/goals/tasks')
  await tick(page, 'Two').check()
  await expect.poll(() => namesIn(page, 'Today'), { timeout: 6000 }).toEqual(['Three'])
  await page.getByRole('button', { name: 'Add task' }).filter({ visible: true }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await moved(page)).toEqual([])
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('a list of another kind doesn’t fly in', async ({ page, openTasks }) => {
  const many = Array.from({ length: 12 }, (_, sort) => ({ title: `Task ${sort}`, due: 0, sort }))
  await watchMovement(page)
  await openTasks(page, many)
  await expect(group(page, 'Today').getByRole('listitem')).toHaveCount(12)
  await settled(page)
  expect((await moved(page)).filter((name) => /^(glide|fade)/.test(name))).toEqual([])
})
