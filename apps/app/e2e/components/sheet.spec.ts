import { expect, test } from './open'

test('a sheet takes focus, keeps it, and gives it back', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Open sheet' })
  await opener.focus()
  await page.keyboard.press('Enter')
  const sheet = page.getByRole('dialog', { name: 'Add a habit' })
  await expect(sheet.getByRole('textbox', { name: 'Name' })).toBeFocused()
  // Everything behind it is hidden from screen readers.
  await expect(page.getByRole('heading', { name: 'Components' })).toHaveCount(0)

  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab')
    expect(await sheet.evaluate((node) => node.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Shift+Tab')
  expect(await sheet.evaluate((node) => node.contains(document.activeElement))).toBe(true)

  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('without a first field, the sheet itself gets focus so its title is read', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open long sheet' }).click()
  const sheet = page.getByRole('dialog', { name: /How streaks count/ })
  await expect(sheet).toBeFocused()
  await expect(sheet).toHaveAccessibleDescription('Only scheduled days count.')
})

test('the back button closes the sheet and stays on the screen', async ({ page }) => {
  await page.getByRole('link', { name: 'Goals' }).click()
  await page.goBack()
  await page.getByRole('button', { name: 'Open sheet' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  const scroll = await page.evaluate(() => scrollY)
  expect(scroll).toBeGreaterThan(0)
  await page.goBack()
  await expect(sheet).toHaveCount(0)
  await expect(page).toHaveURL('/dev/components')
  expect(await page.evaluate(() => scrollY)).toBe(scroll)
})

test('closing a sheet another way leaves no extra step in the history', async ({ page }) => {
  await page.getByRole('link', { name: 'Goals' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Goals' })).toBeVisible()
  await page.goBack()
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Open sheet' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await expect.poll(() => page.evaluate(() => history.state.goalwrenSheets ?? 0)).toBe(0)
  await page.getByRole('link', { name: 'Goals' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Goals' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Components' })).toBeVisible()
})

test('back closes a question on top of a sheet first, then the sheet', async ({ page }) => {
  await page.getByRole('button', { name: 'Open long sheet' }).click()
  const sheet = page.getByRole('dialog', { includeHidden: true })
  await page.getByRole('button', { name: 'Delete habit' }).click()
  const question = page.getByRole('alertdialog', { name: 'Delete this habit?' })
  await expect(question).toBeVisible()
  await page.goBack()
  await expect(question).toHaveCount(0)
  await expect(sheet).toBeVisible()
  await expect(page.getByRole('button', { name: 'Delete habit' })).toBeFocused()
  await page.goBack()
  await expect(sheet).toHaveCount(0)
  await expect(page).toHaveURL('/dev/components')
})

test('answering a question closes it and the sheet under it', async ({ page }) => {
  await page.getByRole('button', { name: 'Open long sheet' }).click()
  await page.getByRole('button', { name: 'Delete habit' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete habit' }).click()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'Habit deleted' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => history.state.goalwrenSheets ?? 0)).toBe(0)
})

test('a question starts on Cancel and says what will happen', async ({ page }) => {
  await page.getByRole('button', { name: 'Ask first' }).click()
  const question = page.getByRole('alertdialog', { name: 'Delete this habit?' })
  await expect(question).toHaveAccessibleDescription(/stays in the trash for 30 days/)
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(question).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Ask first' })).toBeFocused()
})

test('it sits at the bottom on a phone, in the middle on a desktop, and scrolls inside', async ({
  page,
  isMobile,
}) => {
  await page.getByRole('button', { name: 'Open long sheet' }).click()
  const sheet = page.getByRole('dialog')
  const size = page.viewportSize()
  if (!size) throw new Error('no size')
  const edges = async () => {
    const box = await sheet.boundingBox()
    if (!box) throw new Error('nothing to measure')
    return { top: Math.round(box.y), bottom: Math.round(size.height - box.y - box.height) }
  }
  if (isMobile) await expect.poll(async () => (await edges()).bottom).toBe(0)
  else {
    await expect
      .poll(async () => {
        const { top, bottom } = await edges()
        return Math.abs(top - bottom)
      })
      .toBeLessThanOrEqual(1)
  }
  expect((await edges()).top).toBeGreaterThan(0)
  expect(await sheet.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true)
  await sheet.evaluate((node) => node.scrollTo(0, 400))
  await expect(sheet.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 })
  await expect(sheet.getByRole('button', { name: 'Delete habit' })).toBeInViewport({ ratio: 1 })
})

test('the page behind an open sheet is silent, and opening one does not reload it', async ({
  page,
}) => {
  await page.evaluate(() => {
    document.querySelector('main')?.setAttribute('data-same', '')
  })
  await page.getByRole('button', { name: 'Ask first' }).click()
  await expect(page.getByText('Only you can see this.')).toHaveCount(1)
  await expect(page.getByRole('main')).toHaveCount(0)
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.locator('main[data-same]')).toBeVisible()
  await expect(page.locator('.screen')).toHaveCount(1)
})

test('it stays above an on-screen keyboard that covers the page', async ({ page }) => {
  await page.getByRole('button', { name: 'Open sheet' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  await page.evaluate(() => {
    const view = window.visualViewport
    if (!view) throw new Error('no visual viewport')
    Object.defineProperty(view, 'height', { value: innerHeight - 300 })
    view.dispatchEvent(new Event('resize'))
  })
  expect(await sheet.evaluate((node) => node.style.getPropertyValue('--keyboard'))).toBe('300px')
})

test('a link inside a sheet leaves the screen, and back returns to it without the sheet', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open long sheet' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'See your goals' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Goals' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Components' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => history.state.goalwrenSheets ?? 0)).toBe(0)
})
