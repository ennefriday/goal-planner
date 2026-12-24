import type { Page } from '@playwright/test'
import {
  button,
  choose,
  daysAgo,
  expect,
  goalId,
  heading,
  inDays,
  listed,
  progress,
  type SeedGoal,
  section,
  test,
} from './open'

const id = goalId(1)
const AT = `/goals/${id}`
const marathon: SeedGoal = {
  id,
  title: 'Run a half marathon',
  area: 'health',
  tasks: [
    { title: 'Buy shoes', due: inDays(1) },
    { title: 'Check-up', status: 'done' },
  ],
  plans: [
    {
      title: 'Base',
      milestones: [
        { title: 'Run 5 km', status: 'completed' },
        { title: 'Run 10 km', due: inDays(9), tasks: [{ title: 'Find a route' }] },
      ],
    },
  ],
  milestones: [{ title: 'Race day', due: inDays(5) }],
  habits: [{ name: 'Morning run', done: [0, 1, 3] }],
}
/** The status written on the page, or in the note that says why the goal rests. */
const says = (page: Page, words: string) =>
  expect(page.getByRole('main').getByText(words).filter({ visible: true }).last()).toBeVisible()
const habitState = async (page: Page, name: string, state: 'Paused' | '') => {
  const line = section(page, 'Habits').getByRole('link', { name })
  if (state) await expect(line).toContainText(state)
  else await expect(line).not.toContainText('Paused')
}

test('shows progress, what is next, and the habits', async ({ page, openGoals }) => {
  await openGoals(page, [marathon], AT)
  // 100, 0 and 0 for the milestones, 50 for the loose tasks.
  await expect(progress(page)).toContainText('38%')
  await expect(progress(page)).toContainText('1 of 4 parts done')
  const next = section(page, 'Next').getByRole('listitem')
  await expect(next).toContainText(['Buy shoes', 'Race day', 'Find a route'])
  await expect(section(page, 'Habits').getByRole('link')).toContainText(
    'Last seven days: 3 done, 4 missed.',
  )
  await expect(page.getByRole('region', { name: 'Notes' })).toHaveCount(0)

  await next.first().getByRole('checkbox').click()
  await expect(progress(page)).toContainText('2 of 4 parts done')
  await next.filter({ hasText: 'Race day' }).getByRole('checkbox').click()
  await expect(page.getByText('Milestone reached')).toBeVisible()
  await expect(progress(page)).toContainText('3 of 4 parts done')
  await button(page, 'Undo').click()
  await expect(progress(page)).toContainText('2 of 4 parts done')
  // What is done makes room for what follows, after a moment.
  await expect(next).toContainText(['Race day', 'Find a route'])
})

test('a few loose tasks are not shown twice', async ({ page, openGoals }) => {
  const tasks = ['One', 'Two', 'Three'].map((title) => ({ title }))
  await openGoals(page, [{ id, title: 'Small', tasks }], AT)
  await expect(heading(page, 'Steps')).toBeVisible()
  await expect(heading(page, 'Next')).toHaveCount(0)
})

test('hold and resume can take the habits along', async ({ page, openGoals }) => {
  await openGoals(page, [marathon], AT)
  await choose(page, 'Put on hold')
  await button(page, 'Pause the habit too').click()
  await says(page, 'This goal is on hold.')
  await habitState(page, 'Morning run', 'Paused')
  await expect(heading(page, 'Next')).toHaveCount(0)
  await button(page, 'Undo').click()
  await says(page, 'In progress')
  await habitState(page, 'Morning run', '')

  await choose(page, 'Put on hold')
  await button(page, 'Pause the habit too').click()
  await button(page, 'Resume').click()
  await button(page, 'Resume the habit too').click()
  await says(page, 'In progress')
  await habitState(page, 'Morning run', '')
})

test('hold can leave the habits running, and asks nothing without any', async ({
  page,
  openGoals,
}) => {
  const plain = { id: goalId(2), title: 'Plain', percent: 10 }
  await openGoals(page, [marathon, plain], AT)
  await choose(page, 'Put on hold')
  await button(page, 'Keep it running').click()
  await says(page, 'This goal is on hold.')
  await habitState(page, 'Morning run', '')
  await button(page, 'Resume').click()
  await says(page, 'In progress')

  await page.goto(`/goals/${plain.id}`)
  await choose(page, 'Put on hold')
  await expect(page.getByText('Goal on hold')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await says(page, 'This goal is on hold.')
})

test('at 100% it offers to complete, and never does it alone', async ({ page, openGoals }) => {
  const goal = {
    id,
    title: 'Passport',
    start: daysAgo(9),
    tasks: [{ title: 'Photo', status: 'done' }, { title: 'Form' }],
  }
  await openGoals(page, [goal], AT)
  await expect(button(page, 'Complete goal')).toHaveCount(0)
  await section(page, 'Steps').getByRole('checkbox', { name: 'Form' }).click()
  await expect(progress(page)).toContainText('100%')
  await says(page, 'In progress')
  await button(page, 'Complete goal').click()
  const party = page.getByRole('dialog', { name: 'You reached your goal' })
  await expect(party).toContainText('In 10 days')
  await party.getByRole('button', { name: 'Undo' }).click()
  await says(page, 'In progress')
  await button(page, 'Complete goal').click()
  await party.getByRole('button', { name: 'Done' }).click()
  await expect(progress(page)).toContainText('Completed')
  await expect(button(page, 'Add')).toHaveCount(0)

  await choose(page, 'Reopen')
  await expect(progress(page)).toContainText('100%')
})

test('cancel, with a way back', async ({ page, openGoals }) => {
  await openGoals(page, [marathon], AT)
  await choose(page, 'Cancel goal')
  await says(page, 'This goal is cancelled.')
  await button(page, 'Undo').click()
  await says(page, 'In progress')
  await choose(page, 'Cancel goal')
  await button(page, 'Reopen').click()
  await says(page, 'In progress')
})

test('duplicate opens the copy, and undoing it leads back', async ({ page, openGoals }) => {
  await openGoals(page, [marathon], AT)
  await choose(page, 'Duplicate')
  await expect(heading(page, 'Run a half marathon (copy)')).toBeVisible()
  await expect(progress(page)).toContainText('0 of 4 parts done')
  await expect(section(page, 'Habits').getByRole('link')).toContainText('0 done')
  await button(page, 'Undo').click()
  await expect(page).toHaveURL(AT)
  await page.getByRole('link', { name: 'Goals', exact: true }).click()
  await expect(listed(page)).toHaveCount(1)
})

test('archive hides it, and it comes back', async ({ page, openGoals }) => {
  await openGoals(page, [marathon], AT)
  await choose(page, 'Archive')
  await says(page, 'This goal is archived.')
  await expect(button(page, 'Edit')).toHaveCount(0)
  await button(page, 'Undo').click()
  await expect(button(page, 'Edit')).toBeVisible()
  await choose(page, 'Archive')
  await says(page, 'This goal is archived.')
  await page.getByRole('link', { name: 'Goals', exact: true }).click()
  await expect(page.getByText('All your goals are archived.')).toBeVisible()
  await button(page, 'Show archived goals').click()
  await listed(page).click()
  await button(page, 'Bring back').click()
  await expect(button(page, 'Edit')).toBeVisible()
})

test('delete says what goes and what stays, and keeps tasks and habits', async ({
  page,
  openGoals,
}) => {
  await openGoals(page, [marathon], AT)
  await choose(page, 'Delete')
  const sheet = page.getByRole('dialog', { name: 'Delete this goal?' })
  await expect(sheet).toContainText('The goal, 1 plan and 3 milestones go to the trash')
  await expect(sheet).toContainText('3 tasks and 1 habit stay, with their history.')
  await sheet.getByRole('button', { name: 'Delete goal' }).click()
  await expect(page).toHaveURL('/goals')
  await expect(page.getByText('Goal deleted')).toBeVisible()
  await page.goto('/goals/tasks')
  await expect(page.getByRole('checkbox', { name: 'Buy shoes' })).toBeVisible()
  await page.goto('/habits')
  await expect(page.getByRole('link', { name: /Morning run/ })).toBeVisible()

  await page.goto(AT)
  await says(page, 'This goal is in the trash.')
  await button(page, 'Restore goal').click()
  await expect(progress(page)).toContainText('1 of 4 parts done')
})

test('delete can take tasks and habits along, and Undo brings all back', async ({
  page,
  openGoals,
}) => {
  await openGoals(page, [marathon], AT)
  await choose(page, 'Delete')
  const sheet = page.getByRole('dialog', { name: 'Delete this goal?' })
  await sheet.getByRole('switch', { name: 'Also delete the 3 tasks and 1 habit' }).check()
  await expect(sheet).toContainText('The goal, 1 plan, 3 milestones, 3 tasks and 1 habit go')
  await sheet.getByRole('button', { name: 'Delete goal' }).click()
  await expect(page.getByText('What do you want to achieve?')).toBeVisible()
  await button(page, 'Undo').click()
  await listed(page).click()
  await expect(progress(page)).toContainText('1 of 4 parts done')
  await expect(section(page, 'Habits').getByRole('link')).toContainText('Morning run')
})

test('a number goal keeps its updates, and a wrong one can go', async ({ page, openGoals }) => {
  const number = {
    target: 500_000,
    unit: 'saved',
    updates: [
      [30, 50_000],
      [20, 100_000],
      [10, 150_000],
    ] as [number, number][],
  }
  await openGoals(page, [{ id, title: 'House', number }], AT)
  await expect(progress(page)).toContainText('150,000 of 500,000 saved')
  await button(page, 'Update').click()
  const field = page.getByRole('textbox', { name: 'New number' })
  await expect(field).toHaveValue('150000')
  await field.fill('lots')
  await button(page, 'Save').click()
  await expect(page.getByRole('alert')).toHaveText('Enter a number')
  await field.fill('200,000')
  await page.keyboard.press('Enter')
  await expect(progress(page)).toContainText('40%')

  const past = page.getByRole('list', { name: 'Past updates' }).getByRole('listitem')
  await expect(past).toHaveCount(3)
  await button(page, 'Show all 4').click()
  await expect(past).toHaveCount(4)
  await button(page, 'Remove 200,000 saved, Today').click()
  await expect(progress(page)).toContainText('30%')
  await button(page, 'Undo').click()
  await expect(progress(page)).toContainText('40%')
})

test('the line shows from the second day on, and can be read day by day', async ({
  page,
  openGoals,
}) => {
  const fresh = { id: goalId(2), title: 'Fresh', percent: 20 }
  const line = [
    [10, 5],
    [4, 15],
  ] as [number, number][]
  await openGoals(page, [{ id, title: 'Older', percent: 20, line }, fresh], AT)
  const slider = page.getByRole('slider', { name: 'Progress by day' })
  await expect(slider).toHaveAttribute('aria-valuetext', 'Today, 20%')
  await slider.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(slider).toHaveAttribute('aria-valuetext', '19 Dec, 15%')
  await page.keyboard.press('Home')
  await expect(slider).toHaveAttribute('aria-valuetext', '13 Dec, 5%')
  await page.goto(`/goals/${fresh.id}`)
  await expect(progress(page)).toContainText('20%')
  await expect(slider).toHaveCount(0)
})

test('history says what happened in words', async ({ page, openGoals }) => {
  await openGoals(page, [{ id, title: 'Run', tasks: [{ title: 'Buy shoes' }] }], AT)
  await section(page, 'Steps').getByRole('checkbox', { name: 'Buy shoes' }).click()
  await expect(section(page, 'History').getByRole('listitem')).toHaveText([/Task done: Buy shoes$/])
})

test('an address without a goal offers a way on', async ({ page, openGoals }) => {
  await openGoals(page, [marathon], '/goals/nothing')
  await expect(heading(page, 'Goal not found')).toBeVisible()
  await page.getByRole('link', { name: 'See your goals' }).click()
  await expect(page).toHaveURL('/goals')
})
