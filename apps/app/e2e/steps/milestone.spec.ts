import { choose, expect, inDays, marathon, pick, test, visit } from './open'

test('shows when it is due, where it belongs, and its progress', async ({ page, seed }) => {
  const { goal, plan, ten } = marathon(seed)
  await visit(page, `/goals/milestones/${ten}`)
  await expect(page.getByText('Due Friday 1 January, in 9 days · In progress')).toBeVisible()
  await expect(page.getByRole('link', { name: /^Goal: / })).toHaveAttribute(
    'href',
    `/goals/${goal}`,
  )
  const bar = page.getByRole('progressbar', { name: 'Progress' })
  await expect(bar).toHaveAttribute('aria-valuenow', '60')
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Health Run Every day' })).toBeVisible()

  await page.getByRole('checkbox', { name: 'Rest for two days' }).click()
  await expect(bar).toHaveAttribute('aria-valuenow', '80')
  await page.getByRole('checkbox', { name: 'Run 10 km' }).click()
  await expect(page.getByText('All 5 tasks done.')).toBeVisible()
  await page.getByRole('button', { name: 'Complete milestone' }).click()
  await expect(page.getByText(/^Completed on \w+day \d+ \w+/)).toBeVisible()
  await page.getByRole('button', { name: 'Reopen milestone' }).click()
  await expect(page.getByText('Due Friday 1 January')).toBeVisible()

  await page.getByRole('link', { name: 'Plan: Train for 12 weeks' }).click()
  await expect(page).toHaveURL(`/goals/plans/${plan}`)
})

test('without tasks it is ticked, or set by hand', async ({ page, seed }) => {
  const { plan, shoes } = marathon(seed)
  await visit(page, `/goals/milestones/${shoes}`)
  await expect(page.getByText('Overdue, Monday 21 December, 2 days ago')).toBeVisible()
  const slider = page.getByRole('slider', { name: 'How far are you?' })
  await slider.focus()
  for (let n = 0; n < 8; n++) await page.keyboard.press('ArrowRight')
  await expect(slider).toHaveValue('40')
  await expect(slider).toBeFocused()
  await expect(page.getByText('· In progress')).toBeVisible()
  await visit(page, page.url())
  await expect(slider).toHaveValue('40')
  const box = await slider.boundingBox()
  await slider.click({ position: { x: (box?.width ?? 0) * 0.75, y: 22 } })
  await expect(slider).toHaveValue('75')

  await page.getByRole('link', { name: 'Plan: Train for 12 weeks' }).click()
  await expect(page).toHaveURL(`/goals/plans/${plan}`)
  await expect(page.getByText('· 75%')).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('checkbox', { name: 'Mark as done' }).check()
  await expect(slider).toHaveCount(0)
  await expect(page.getByText(/^Completed on \w+day \d+ \w+/)).toBeVisible()
  await page.getByRole('checkbox', { name: 'Done' }).uncheck()
  await expect(slider).toHaveValue('75')

  await page.getByRole('button', { name: 'Add task' }).click()
  await page.keyboard.type('Call the shop')
  await page.keyboard.press('Enter')
  // From now on its tasks say how far it is.
  await expect(slider).toHaveCount(0)
  await expect(page.getByText('0 of 1 task done')).toBeVisible()
})

test('is edited, moved, cancelled and deleted', async ({ page, seed }) => {
  const { plan, ten } = marathon(seed)
  const other = seed.goal('Stay healthy at sixty')
  await visit(page, `/goals/milestones/${ten}`)

  await page.getByRole('button', { name: 'Edit' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit milestone' })
  await edit.getByRole('button', { name: /^Due date/ }).click()
  await edit.getByLabel('Due', { exact: true }).fill(inDays(1))
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Due Thursday 24 December, tomorrow')).toBeVisible()

  await choose(page, 'Move to another place')
  const move = page.getByRole('dialog', { name: 'Move this milestone' })
  await expect(move).toContainText('It takes its 5 tasks and 1 habit along.')
  await pick(move, 'Stay healthy at sixty')
  await move.getByRole('button', { name: 'Move milestone' }).click()
  await expect(page.getByRole('link', { name: /^Goal: / })).toHaveAttribute(
    'href',
    `/goals/${other}`,
  )
  await expect(page.getByRole('link', { name: /^Plan: / })).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('link', { name: /^Plan: / })).toHaveAttribute(
    'href',
    `/goals/plans/${plan}`,
  )

  await choose(page, 'Cancel milestone')
  await expect(page.getByRole('button', { name: 'Reopen milestone' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Reopen milestone' })).toHaveCount(0)

  await choose(page, 'Delete')
  const remove = page.getByRole('dialog', { name: 'Delete this milestone?' })
  await expect(remove).toContainText('You keep its 5 tasks and 1 habit.')
  await remove.getByRole('button', { name: 'Delete milestone' }).click()
  // Back to the plan, where its tasks are now loose.
  await expect(page).toHaveURL(`/goals/plans/${plan}`)
  await expect(page.getByRole('list', { name: 'Other tasks' })).toContainText('Rest for two days')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('link', { name: /^Run 10 km/ }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Steps in Run 10 km' }).click()
  await expect(page.getByRole('list', { name: 'Tasks in Run 10 km' })).toContainText(
    'Rest for two days',
  )
})
