import type { Page } from '@playwright/test'
import { choose, expect, inDays, marathon, pick, TODAY, test, visit } from './open'

const progress = (page: Page) => page.getByRole('progressbar', { name: 'Progress', exact: true })
const milestones = (page: Page) =>
  page.getByRole('list', { name: 'Milestones', exact: true }).locator(':scope > li')
const undo = (page: Page) => page.getByRole('button', { name: 'Undo' }).click()

test('grows from nothing: a milestone, its tasks, and progress as they are ticked', async ({
  page,
  seed,
}) => {
  await visit(page, `/goals/plans/${seed.plan('Read more')}`)
  await expect(page.getByText('What has to happen first?')).toBeVisible()
  await page.getByRole('button', { name: 'Add a milestone' }).click()
  const sheet = page.getByRole('dialog', { name: 'Add a milestone' })
  await expect(sheet.getByLabel('Name')).toBeFocused()
  await page.keyboard.type('Finish one book')
  await page.keyboard.press('Enter')
  await expect(sheet).toHaveCount(0)
  await expect(progress(page)).toHaveAttribute('aria-valuenow', '0')

  await page.getByRole('button', { name: 'Steps in Finish one book' }).click()
  await page.getByRole('button', { name: 'Add task to Finish one book' }).click()
  await expect(page.getByLabel('New task')).toBeFocused()
  await page.keyboard.type('Choose the book')
  await page.keyboard.press('Enter')
  const tasks = page.getByRole('list', { name: 'Tasks in Finish one book' }).getByRole('listitem')
  await expect(tasks).toHaveCount(1)
  await page.clock.setFixedTime(`${TODAY}T09:01:00`)
  // The line stays ready for the next one.
  await page.keyboard.type('Read ten pages')
  await page.keyboard.press('Enter')
  await expect(tasks).toHaveText(['Choose the book', 'Read ten pages'])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Add task to Finish one book' })).toBeFocused()

  await page.getByRole('checkbox', { name: 'Choose the book' }).click()
  await expect(progress(page)).toHaveAttribute('aria-valuenow', '50')
  await expect(page.getByText('1 of 2 tasks')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Read ten pages' }).click()
  await expect(progress(page)).toHaveAttribute('aria-valuenow', '100')
  // What was just ticked stays where it is.
  await expect(tasks).toHaveCount(2)

  await expect(page.getByText('Everything in this plan is done.')).toBeVisible()
  await page.getByRole('button', { name: 'Complete plan' }).click()
  await expect(page.getByRole('main').getByText('Completed', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add task', exact: true })).toHaveCount(0)
  await visit(page, page.url())
  await expect(page.getByText('All 2 tasks done')).toBeVisible()
  await expect(tasks).toHaveCount(0)
  await page.getByRole('button', { name: 'Reopen plan' }).click()
  await expect(page.getByRole('button', { name: 'Add task', exact: true })).toBeVisible()
})

test('a milestone without tasks is ticked, one with open tasks says what is left', async ({
  page,
  seed,
}) => {
  const { plan } = marathon(seed)
  await visit(page, `/goals/plans/${plan}`)
  const shoes = page.getByRole('checkbox', { name: 'Get fitted for proper shoes' })
  await shoes.check()
  await expect(shoes).toBeChecked()
  await expect(page.getByText('2 of 4 milestones done')).toBeVisible()
  await shoes.uncheck()
  await expect(page.getByText('1 of 4 milestones done')).toBeVisible()

  await page.getByRole('checkbox', { name: 'Run 10 km' }).first().check()
  await expect(page.getByText('Milestone completed. 2 tasks are still open.')).toBeVisible()
  await expect(page.getByText('2 of 4 milestones done')).toBeVisible()
  await undo(page)
  await expect(page.getByText('1 of 4 milestones done')).toBeVisible()
})

test('hides what is done until asked', async ({ page, seed }) => {
  const { plan } = marathon(seed)
  await visit(page, `/goals/plans/${plan}`)
  await expect(milestones(page)).toHaveCount(3)
  await page.getByRole('button', { name: 'Show done (4)' }).click()
  await expect(milestones(page)).toHaveCount(4)
  await expect(page.getByRole('checkbox', { name: 'Run 9 km' })).toBeChecked()
  await page.getByRole('checkbox', { name: 'Get fitted for proper shoes' }).check()
  await expect(page.getByText('2 of 4 milestones done')).toBeVisible()
  await page.getByRole('button', { name: 'Hide done' }).click()
  await expect(milestones(page)).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Show done (5)' })).toBeVisible()
})

test('three views of the milestones, remembered on this device', async ({ page, seed }) => {
  const { plan } = marathon(seed)
  await visit(page, `/goals/plans/${plan}`)
  await page.getByRole('radio', { name: 'Timeline' }).check()
  const stops = page.getByRole('list', { name: 'Milestones by date' }).getByRole('listitem')
  await expect(stops).toHaveText([
    /^3 DecRun 5 km without stopping/,
    /^21 DecGet fitted for proper shoesOverdue, 2 days ago/,
    'Today',
    /^1 JanRun 10 kmIn 9 days · 3 of 5 tasks/,
  ])
  await expect(page.locator('[aria-current=date]')).toHaveText('Today')
  await expect(page.getByRole('list', { name: 'Milestones without a date' })).toHaveText(
    'Finish a practice race',
  )

  await page.getByRole('radio', { name: 'Progress' }).check()
  await expect(page.getByRole('progressbar', { name: 'Progress of Run 10 km' })).toHaveAttribute(
    'aria-valuenow',
    '60',
  )
  await visit(page, page.url())
  await expect(page.getByRole('radio', { name: 'Progress' })).toBeChecked()
  await page
    .getByRole('list', { name: 'Progress of each milestone' })
    .getByRole('link', { name: /^Finish a practice race/ })
    .click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Finish a practice race' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('radio', { name: 'Progress' })).toBeChecked()
})

test('keeps the order the user gives, around what is hidden', async ({ page, seed }) => {
  const { plan } = marathon(seed)
  await visit(page, `/goals/plans/${plan}`)
  await page.getByRole('button', { name: 'Change the order' }).click()
  const up = page.getByRole('button', { name: 'Move Finish a practice race up' })
  await up.click()
  await expect(milestones(page)).toContainText(['Run 10 km', 'Finish', 'Get fitted'])
  await expect(up).toBeFocused()
  await up.press('Enter')
  await expect(milestones(page)).toContainText(['Finish', 'Run 10 km', 'Get fitted'])
  await expect(up).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'Done with the order' }).click()
  await visit(page, page.url())
  await expect(milestones(page)).toContainText(['Finish', 'Run 10 km', 'Get fitted'])
})

test('changes status from the menu, with a way back', async ({ page, seed }) => {
  const plan = seed.plan('Read more', { status: 'draft' })
  seed.tasks(['Choose a book'], { plan_id: plan })
  await visit(page, `/goals/plans/${plan}`)
  const status = page.getByRole('main').locator('header')
  await expect(status).toContainText('Draft')
  await page.getByRole('button', { name: 'Start plan' }).click()
  await expect(status).toContainText('Active')
  await choose(page, 'Put on hold')
  await expect(status).toContainText('On hold')
  await expect(page.getByRole('button', { name: 'Resume plan' })).toBeVisible()
  await undo(page)
  await expect(status).toContainText('Active')
  await choose(page, 'Cancel plan')
  await expect(status).toContainText('Cancelled')
  await page.getByRole('button', { name: 'Reopen plan' }).click()
  await expect(status).toContainText('Active')
  await choose(page, 'Back to draft')
  await expect(status).toContainText('Draft')
})

test('moves to another goal with everything in it, and back', async ({ page, seed }) => {
  const { goal, plan } = marathon(seed)
  const other = seed.goal('Stay healthy at sixty')
  await visit(page, `/goals/plans/${plan}`)
  await expect(page.getByRole('link', { name: 'Goal: Run a half' })).toHaveAttribute(
    'href',
    `/goals/${goal}`,
  )
  await choose(page, 'Move to another goal')
  const sheet = page.getByRole('dialog', { name: 'Move this plan' })
  await expect(sheet).toContainText('It takes its 4 milestones, 9 tasks and 2 habits along.')
  await pick(sheet, 'Stay healthy at sixty')
  await sheet.getByRole('button', { name: 'Move plan' }).click()
  const link = page.getByRole('link', { name: /^Goal: / })
  await expect(link).toHaveAttribute('href', `/goals/${other}`)
  await expect(page.getByText('1 of 4 milestones done')).toBeVisible()
  await undo(page)
  await expect(link).toHaveAttribute('href', `/goals/${goal}`)
})

test('deleting keeps tasks and habits, and Undo brings the plan back', async ({ page, seed }) => {
  const { plan } = marathon(seed)
  await visit(page, `/goals/plans/${plan}`)
  await choose(page, 'Delete')
  const sheet = page.getByRole('dialog', { name: 'Delete this plan?' })
  await expect(sheet).toContainText(
    'The plan and its 4 milestones go to the trash. You can bring them back for 30 days, in Settings. You keep its 9 tasks and 2 habits.',
  )
  await sheet.getByRole('button', { name: 'Delete plan' }).click()
  await expect(page.getByText('Plan deleted')).toBeVisible()
  await visit(page, '/goals/tasks')
  await expect(page.getByRole('main').getByText('Buy a running belt')).toBeVisible()

  await visit(page, `/goals/plans/${plan}`)
  await expect(page.getByText('This plan is in the trash.')).toBeVisible()
  await page.getByRole('button', { name: 'Restore plan' }).click()
  await expect(page.getByText('1 of 4 milestones done')).toBeVisible()

  await choose(page, 'Delete')
  await sheet.getByRole('switch', { name: 'Delete its 9 tasks and 2 habits too' }).check()
  await expect(sheet).toContainText('The plan and its 4 milestones, 9 tasks and 2 habits go')
  await sheet.getByRole('button', { name: 'Delete plan' }).click()
  await expect.poll(() => seed.row(plan)?.deleted_at).toBeTruthy()
  await undo(page)
  await expect.poll(() => seed.row(plan)?.deleted_at).toBeNull()
  await visit(page, `/goals/plans/${plan}`)
  await expect(page.getByText('1 of 4 milestones done')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Buy a running belt' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Stretch for ten minutes/ })).toBeVisible()
})

test('the sheet needs only a name, and refuses an end before the start', async ({ page, seed }) => {
  const { goal, plan } = marathon(seed)
  await visit(page, `/goals/plans/${plan}`)
  const editButton = page.getByRole('button', { name: 'Edit' })
  await editButton.click()
  const sheet = page.getByRole('dialog', { name: 'Edit plan' })
  await sheet.getByLabel('Name').fill('')
  await sheet.getByRole('button', { name: 'Save changes' }).click()
  await expect(sheet.getByText('Give it a name')).toBeVisible()
  await expect(sheet.getByLabel('Name')).toBeFocused()
  await sheet.getByLabel('Name').fill('Train for ten weeks')

  await sheet.getByRole('button', { name: /^Dates/ }).click()
  await sheet.getByLabel('End').fill(inDays(-60))
  await sheet.getByRole('button', { name: /^Dates/ }).click()
  await sheet.getByRole('button', { name: 'Save changes' }).click()
  // The part with the mistake opens by itself.
  await expect(sheet.getByText('Choose an end date after the start')).toBeVisible()
  await expect(sheet.getByLabel('End')).toBeFocused()

  await sheet.getByRole('button', { name: 'Close' }).click()
  const ask = page.getByRole('alertdialog', { name: 'Leave without saving?' })
  await ask.getByRole('button', { name: 'Keep editing' }).click()
  await sheet.getByLabel('End').fill(inDays(30))
  await sheet.getByRole('button', { name: /^Strategy/ }).click()
  await sheet.getByLabel('How will you get there?').fill('Slow and steady.')
  await sheet.getByRole('button', { name: 'Save changes' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(editButton).toBeFocused()
  await expect(page.getByRole('heading', { level: 1, name: 'Train for ten weeks' })).toBeVisible()
  await expect(page.getByText('Slow and steady.')).toBeVisible()
  await expect(page.getByText('13 Nov to 22 Jan')).toBeVisible()
  await expect(page.getByRole('link', { name: /^Goal: / })).toHaveAttribute(
    'href',
    `/goals/${goal}`,
  )

  await editButton.click()
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toHaveCount(0)
})

test('an address without a plan says so', async ({ page, seed }) => {
  const { goal, plan } = marathon(seed)
  await visit(page, '/goals/plans/00000000-0000-4000-8000-000000000000')
  await expect(page.getByRole('heading', { name: 'Plan not found' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'See your goals' })).toBeVisible()

  // Deleted on another device, together with its goal.
  const deleted_at = new Date().toISOString()
  seed.change('goals', goal, { deleted_at }, deleted_at)
  seed.change('plans', plan, { deleted_at }, deleted_at)
  await visit(page, `/goals/plans/${plan}`)
  await expect(page.getByText('together with the goal “Run a half marathon')).toBeVisible()
  await page.getByRole('button', { name: 'Restore goal' }).click()
  await expect(page.getByText('1 of 4 milestones done')).toBeVisible()
})
