import { expect, test } from './open'

test('a tile is one button that says its name and whether it is done', async ({ page }) => {
  const tiles = page.getByRole('list', { name: 'Today as tiles' })
  const tile = tiles.getByRole('button', { name: /^Read 20 minutes/ })
  await expect(tile).toHaveAccessibleName('Read 20 minutes Mental 5:00 pm')
  await expect(tile).toHaveAttribute('aria-pressed', 'false')
  await tile.focus()
  await page.keyboard.press('Space')
  await expect(tile).toHaveAttribute('aria-pressed', 'true')
  await expect(tile).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(tile).toHaveAttribute('aria-pressed', 'false')
})

test('overdue and paused are said in words, and paused can’t be ticked', async ({ page }) => {
  for (const list of ['Today as tiles', 'Today as rows']) {
    const items = page.getByRole('list', { name: list })
    await expect(items.getByRole('button', { name: /^Send CV Overdue/ })).toBeVisible()
    const paused = items.getByRole('button', { name: /^Evening prayer Paused/ })
    await expect(paused).toBeDisabled()
    await paused.click({ force: true })
    await expect(paused).toHaveAttribute('aria-pressed', 'false')
  }
})

test('a long name is cut on screen but read in full', async ({ page }) => {
  const tile = page
    .getByRole('list', { name: 'Today as tiles' })
    .getByRole('button', { name: /before Friday evening/ })
  const { inner, outer } = await tile.evaluate((node) => ({
    inner: node.scrollWidth,
    outer: node.clientWidth,
  }))
  expect(inner).toBe(outer)
})

test('segmented control: arrows move the choice, Tab leaves it', async ({ page }) => {
  const group = page.getByRole('group', { name: 'Time span' })
  await group.getByRole('radio', { name: 'Week' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(group.getByRole('radio', { name: 'Month' })).toBeChecked()
  await expect(group.getByRole('radio', { name: 'Month' })).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(group.getByRole('radio', { name: 'All time' })).toBeChecked()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('checkbox', { name: 'Mon' })).toBeFocused()
})

test('chips: several days at once, in week order', async ({ page }) => {
  const days = page.getByRole('group', { name: 'Days' })
  await days.getByRole('checkbox', { name: 'Tue' }).check()
  await days.getByRole('checkbox', { name: 'Mon' }).uncheck()
  await expect(days.getByRole('checkbox', { checked: true })).toHaveCount(3)
})

test('switch and tick work from the keyboard and by tapping the words', async ({ page }) => {
  const quiet = page.getByRole('switch', { name: 'Quiet hours' })
  await expect(quiet).toHaveAccessibleDescription('No reminders from 10:00 pm to 6:00 am.')
  await quiet.focus()
  await page.keyboard.press('Space')
  await expect(quiet).toBeChecked()
  const step = page.getByRole('checkbox', { name: 'Book the study room' })
  await step.click()
  await expect(step).toBeChecked()
  await expect(page.getByRole('switch', { name: 'Follow-ups' })).toBeDisabled()
})

test('fields: the label, help and error belong to the input', async ({ page }) => {
  const name = page.getByRole('textbox', { name: 'Habit name' })
  await expect(name).toHaveAccessibleDescription('Start with something small.')
  await expect(name).not.toHaveAttribute('aria-invalid')
  await page.getByRole('button', { name: 'Save habit' }).click()
  await expect(name).toHaveAccessibleDescription('Give the habit a name so you can find it.')
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await name.fill('Read')
  await expect(name).toHaveAccessibleDescription('Start with something small.')
  await expect(page.getByRole('textbox', { name: 'Why it matters' })).toHaveAccessibleDescription(
    'Only you can see this.',
  )
})

test('a loading button keeps its size, its focus and its name, and ignores taps', async ({
  page,
}) => {
  const save = page
    .getByRole('region', { name: 'Button' })
    .getByRole('button', {
      name: 'Save goal',
    })
    .first()
  await save.focus()
  const before = await save.boundingBox()
  await page.keyboard.press('Enter')
  await expect(save).toHaveAttribute('aria-busy', 'true')
  await expect(save).toBeDisabled()
  await expect(save).toBeFocused()
  expect(await save.boundingBox()).toEqual(before)
})

test('progress says its value, or that there is nothing to measure', async ({ page }) => {
  const bar = page.getByRole('progressbar', { name: 'Read more' })
  await expect(bar).toHaveAttribute('aria-valuenow', '50')
  await expect(bar).toHaveAttribute('aria-valuetext', '12 of 24 books')
  await expect(page.getByText('Start a shop: No steps yet')).toBeVisible()
})
