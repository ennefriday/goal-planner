import {
  button,
  expect,
  goalId,
  heading,
  inDays,
  listed,
  openForm,
  part,
  progress,
  test,
} from './open'

test('the first goal: only a name, and its page offers the first step', async ({
  page,
  openGoals,
}) => {
  await openGoals(page)
  await expect(page.getByText('What do you want to achieve?')).toBeVisible()
  const sheet = await openForm(page)
  await expect(sheet.getByLabel('Name')).toBeFocused()
  await sheet.getByLabel('Name').fill('Run 10 km')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/goals\/[0-9a-f-]{36}$/)
  await expect(page).toHaveTitle('Run 10 km · Goalwren')
  await expect(progress(page)).toContainText('No steps yet')
  await expect(heading(page, 'What’s the first step?')).toBeVisible()

  await button(page, 'Task One thing to do').click()
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Buy shoes')
  await page.getByRole('dialog').getByRole('button', { name: 'Add task' }).click()
  await expect(progress(page)).toContainText('0 of 1 task done')
  await expect(heading(page, 'What’s the first step?')).toHaveCount(0)
  await expect(button(page, 'Add')).toBeVisible()
})

for (const kind of ['Habit', 'Milestone', 'Plan']) {
  test(`the first step can be a ${kind.toLowerCase()}`, async ({ page, openGoals }) => {
    await openGoals(page, [{ id: goalId(1), title: 'Run' }], `/goals/${goalId(1)}`)
    await page.getByRole('button', { name: new RegExp(`^${kind} `) }).click()
    const sheet = page.getByRole('dialog')
    await sheet.getByLabel('Name', { exact: true }).fill('First')
    await sheet.getByRole('button', { name: `Add ${kind.toLowerCase()}` }).click()
    await expect(sheet).toHaveCount(0)
    await expect(heading(page, 'What’s the first step?')).toHaveCount(0)
    await expect(page.getByText(`${kind} added: First`)).toBeVisible()
    if (kind !== 'Habit') return
    // It is linked to the goal, but never moves its progress.
    await expect(heading(page, 'Habits')).toBeVisible()
    await expect(progress(page)).toContainText('Habits don’t count here.')
  })
}

test('why, a new life area, dates and a number', async ({ page, openGoals }) => {
  await openGoals(page)
  const sheet = await openForm(page)
  await sheet.getByLabel('Name', { exact: true }).fill('Lose weight')
  await part(page, 'Why it matters').click()
  await sheet.getByRole('textbox', { name: 'Why it matters' }).fill('To feel light again')
  await part(page, 'Life area').click()
  await sheet.getByRole('radio', { name: 'New area' }).check()
  await sheet.getByLabel('Area name').fill('Body')
  await sheet.getByRole('radio', { name: 'Career' }).check()
  await part(page, 'Dates').click()
  await sheet.getByLabel('Deadline').fill(inDays(12))
  await part(page, 'How to measure it').click()
  await sheet.getByRole('radio', { name: 'A number' }).check()
  await sheet.getByLabel('From').fill('90')
  await sheet.getByLabel('To').fill('75')
  await sheet.getByLabel('Unit').fill('kg')
  await expect(part(page, 'How to measure it')).toContainText('90 to 75 kg')
  await button(page, 'Add goal').last().click()

  await expect(heading(page, 'Lose weight')).toBeVisible()
  await expect(page.getByText('To feel light again')).toBeVisible()
  await expect(page.getByText('By 4 January 2027 · In 12 days')).toBeVisible()
  await expect(progress(page)).toContainText('90 kg now, from 90 to 75')
  await expect(page.getByText('Body').filter({ visible: true }).last()).toBeVisible()
  await page.goto('/goals')
  await expect(listed(page)).toHaveAttribute('data-area', 'career')
  await expect(listed(page)).toContainText('In 12 days')
})

test('a goal measured by hand', async ({ page, openGoals }) => {
  await openGoals(page)
  const sheet = await openForm(page)
  await sheet.getByLabel('Name').fill('Learn Spanish')
  await part(page, 'How to measure it').click()
  await sheet.getByRole('radio', { name: 'By hand' }).check()
  await button(page, 'Add goal').last().click()
  await expect(progress(page)).toContainText('Set by hand')
  await expect(page.getByText('Not started').filter({ visible: true })).toBeVisible()

  await button(page, 'Update').click()
  const slider = page.getByRole('slider', { name: 'Progress' })
  await expect(slider).toBeFocused()
  await slider.fill('40')
  await expect(page.getByRole('dialog')).toContainText('40%')
  await button(page, 'Save').click()
  await expect(progress(page)).toContainText('40%')
  await expect(page.getByText('In progress').filter({ visible: true })).toBeVisible()
})

test('mistakes are explained by the field, and its part opens', async ({ page, openGoals }) => {
  await openGoals(page)
  const sheet = await openForm(page)
  const alert = sheet.getByRole('alert')
  const save = button(page, 'Add goal').last()
  await save.click()
  await expect(alert).toHaveText('Give it a name')
  await expect(sheet.getByLabel('Name')).toBeFocused()
  await sheet.getByLabel('Name').fill('Save')

  await part(page, 'Dates').click()
  await sheet.getByLabel('Start').fill(inDays(5))
  await sheet.getByLabel('Deadline').fill(inDays(4))
  await part(page, 'Dates').click()
  await save.click()
  await expect(alert).toHaveText('The deadline is before the start')
  await expect(sheet.getByLabel('Deadline')).toBeFocused()
  await sheet.getByLabel('Deadline').fill(inDays(5))
  await expect(alert).toHaveCount(0)

  await part(page, 'How to measure it').click()
  await sheet.getByRole('radio', { name: 'A number' }).check()
  await save.click()
  await expect(alert).toHaveText('Enter a number')
  await expect(sheet.getByLabel('To')).toBeFocused()
  await sheet.getByLabel('To').fill('0')
  await save.click()
  await expect(alert).toHaveText('The target is the same as the start')
  await sheet.getByLabel('To').fill('5,000')
  await save.click()
  await expect(progress(page)).toContainText('0 of 5,000')
})

test('closing asks first when something was typed', async ({ page, openGoals }) => {
  await openGoals(page)
  let sheet = await openForm(page)
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  sheet = await openForm(page)
  await sheet.getByLabel('Name').fill('Run')
  // The phone's back button asks too, from the moment the browser has the open form as a step to go back from.
  await page.waitForFunction(() => history.state?.goalwrenSheets === 1)
  await page.goBack()
  const question = page.getByRole('alertdialog', { name: 'Leave this goal?' })
  await question.getByRole('button', { name: 'Keep editing' }).click()
  await expect(sheet.getByLabel('Name')).toHaveValue('Run')
  await sheet.getByRole('button', { name: 'Close' }).click()
  await question.getByRole('button', { name: 'Discard goal' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('What do you want to achieve?')).toBeVisible()
})

test('an edit keeps what another device changed, and notes have their own way in', async ({
  page,
  openGoals,
  server,
  me,
}) => {
  const id = goalId(1)
  const goal = { id, title: 'Run', why: 'Health', notes: 'Easy days easy.', deadline: inDays(3) }
  await openGoals(page, [goal], `/goals/${id}`)
  await button(page, 'Edit').click()
  const sheet = page.getByRole('dialog', { name: 'Edit goal' })
  await sheet.getByLabel('Name').fill('Run far')
  server.save(me, 'goals', { why: 'For my brother' }, id)
  await button(page, 'Save changes').click()
  await expect(heading(page, 'Run far')).toBeVisible()
  const sent = () =>
    [...server.data.account(me.id).rows.values()].find(({ row }) => row.id === id)?.row
  await expect.poll(() => sent()?.title).toBe('Run far')
  expect(sent()?.why).toBe('For my brother')

  await button(page, 'Edit notes').click()
  const notes = sheet.getByRole('textbox', { name: 'Notes' })
  await expect(notes).toBeFocused()
  await notes.fill('Easy days easy.\nSunday long.')
  await button(page, 'Save changes').click()
  await expect(page.getByRole('region', { name: 'Notes' })).toContainText('Sunday long.')
})
