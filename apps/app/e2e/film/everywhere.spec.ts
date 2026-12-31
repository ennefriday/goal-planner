// biome-ignore-all lint: a tool, not a test. The computer, and the phone without a connection, for the films.
import { goals } from './life'
import { onDesk, onPhone, ready, settled, shoot, test } from './shoot'

test.describe('desk', () => {
  onDesk()
  const SCREENS: [string, string, number?][] = [
    ['desk-today', '/', 3],
    ['desk-goals', `/goals/${goals.run}`, 3],
    ['desk-habits', '/habits', 3],
    ['desk-journal', '/journal', 3],
    ['desk-progress', '/progress?unit=month', 7],
  ]
  for (const [name, path, done] of SCREENS)
    test(name, async ({ page, film }) => {
      await film({ path, life: { done } })
      if (name === 'desk-progress') await page.waitForTimeout(2000)
      await shoot(page, name)
    })
  // A tick on the phone arriving on the computer: the same screen with one fewer and one more.
  for (const done of [2, 4])
    test(`desk-today-${done}`, async ({ page, film }) => {
      await film({ life: { done } })
      await shoot(page, `desk-today-${done}`)
    })
  test('desk-today-dark', async ({ page, film }) => {
    await film({ life: { done: 3 }, dark: true })
    await shoot(page, 'desk-today-dark')
  })
})

test.describe('phone', () => {
  onPhone()
  test.use({ mayLog: /ERR_INTERNET_DISCONNECTED/ })

  test('today-offline, then a tick', async ({ page, context, film, server }) => {
    await film({ life: { done: 3 } })
    await page.waitForTimeout(1500)
    server.down = true
    await context.setOffline(true)
    await page.getByText('Offline', { exact: true }).first().waitFor()
    await ready(page)
    await shoot(page, 'today-offline', {
      at: { 'mark:Offline': page.getByText('Offline', { exact: true }) },
    })
    await page.getByRole('main').getByRole('button', { name: /^Pray/ }).click()
    await page.waitForTimeout(1500)
    await settled(page)
    await shoot(page, 'today-offline-ticked', {
      at: { 'mark:Offline': page.getByText('Offline', { exact: true }) },
    })
  })
})
