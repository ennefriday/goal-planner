// biome-ignore-all lint: a tool, not a test. Tasks, for the films.
import { onPhone, ready, settled, shoot, test } from './shoot'

onPhone()

const list = '/goals/tasks'
const open = async (page: any, name: string) => {
  await page
    .getByRole('main')
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .click()
  const sheet = page.getByRole('dialog', { name: 'Task' })
  await sheet.waitFor()
  await ready(page)
  return sheet
}

test('tasks-long', async ({ page, film }) => {
  await film({ path: list })
  await shoot(page, 'tasks-long', { long: true })
})

test('tasks-quick-add', async ({ page, film }) => {
  await film({ path: list })
  const field = page.getByRole('textbox', { name: 'Add a task' })
  await field.fill('Ask the coach about shoes')
  await page.waitForTimeout(600)
  await shoot(page, 'tasks-quick-add', { focus: true, at: { 'field:Add a task': field } })
  await field.press('Enter')
  await page
    .getByRole('main')
    .getByRole('button', { name: /^Ask the coach/ })
    .waitFor()
  await page.waitForTimeout(1200)
  await shoot(page, 'tasks-quick-added', { focus: true, at: { 'field:Add a task': field } })
})

test('task-sheet-long', async ({ page, film }) => {
  await film({ path: list })
  await open(page, 'Sign up for the race')
  await shoot(page, 'task-sheet-long', { long: true })
})

test('task-remind', async ({ page, film }) => {
  await film({ path: list })
  const sheet = await open(page, 'Sign up for the race')
  await sheet.getByRole('button', { name: /^Remind me/ }).click()
  await page.waitForTimeout(600)
  await shoot(page, 'task-remind', { long: true })
})

test('task-ticked', async ({ page, film }) => {
  await film({ path: list })
  await shoot(page, 'task-before-tick')
  await page.getByRole('checkbox', { name: 'Buy running shoes', exact: true }).click()
  await page.waitForTimeout(500)
  await settled(page)
  await shoot(page, 'task-ticked')
})
